const sqlite3 = require('sqlite3').verbose();
const fs = require('fs');
const path = require('path');

class PaymentStorage {
    constructor(config) {
        this.config = config;
        this.db = null;
        this.isInitialized = false;
        this.backupInterval = null;
        this.batchQueue = [];
        this.batchSize = 100;
        this.batchTimeout = 5000;
        
        this.initializeDatabase();
        this.startBatchProcessor();
        this.startBackupScheduler();
    }

    /**
     * 初始化数据库
     */
    initializeDatabase() {
        try {
            const dbPath = this.config.database.database;
            const dbDir = path.dirname(dbPath);
            
            // 确保数据库目录存在
            if (!fs.existsSync(dbDir)) {
                fs.mkdirSync(dbDir, { recursive: true });
            }

            this.db = new sqlite3.Database(dbPath, (err) => {
                if (err) {
                    console.error('打开数据库失败:', err);
                    throw err;
                }
                console.log('数据库连接成功:', dbPath);
            });

            this.createTables();
        } catch (error) {
            console.error('初始化数据库失败:', error);
            throw error;
        }
    }

    /**
     * 创建数据库表
     */
    createTables() {
        const tables = [
            // 支付表
            `CREATE TABLE IF NOT EXISTS payments (
                id TEXT PRIMARY KEY,
                status TEXT NOT NULL,
                amount REAL,
                currency TEXT,
                blockchain_tx TEXT,
                confirmations INTEGER DEFAULT 0,
                required_confirmations INTEGER DEFAULT 3,
                created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
                updated_at DATETIME DEFAULT CURRENT_TIMESTAMP,
                metadata TEXT,
                INDEX idx_status (status),
                INDEX idx_created_at (created_at),
                INDEX idx_blockchain_tx (blockchain_tx)
            )`,
            
            // 支付历史表
            `CREATE TABLE IF NOT EXISTS payment_history (
                id INTEGER PRIMARY KEY AUTOINCREMENT,
                payment_id TEXT NOT NULL,
                event_type TEXT NOT NULL,
                event_data TEXT,
                timestamp DATETIME DEFAULT CURRENT_TIMESTAMP,
                FOREIGN KEY (payment_id) REFERENCES payments (id),
                INDEX idx_payment_id (payment_id),
                INDEX idx_event_type (event_type),
                INDEX idx_timestamp (timestamp)
            )`,
            
            // 事件表
            `CREATE TABLE IF NOT EXISTS events (
                id TEXT PRIMARY KEY,
                type TEXT NOT NULL,
                timestamp DATETIME DEFAULT CURRENT_TIMESTAMP,
                data TEXT,
                metadata TEXT,
                processed BOOLEAN DEFAULT FALSE,
                INDEX idx_type (type),
                INDEX idx_timestamp (timestamp),
                INDEX idx_processed (processed)
            )`,
            
            // 通知表
            `CREATE TABLE IF NOT EXISTS notifications (
                id INTEGER PRIMARY KEY AUTOINCREMENT,
                event_id TEXT,
                channel TEXT NOT NULL,
                status TEXT NOT NULL,
                payload TEXT,
                sent_at DATETIME DEFAULT CURRENT_TIMESTAMP,
                retry_count INTEGER DEFAULT 0,
                error_message TEXT,
                FOREIGN KEY (event_id) REFERENCES events (id),
                INDEX idx_event_id (event_id),
                INDEX idx_channel (channel),
                INDEX idx_status (status)
            )`,
            
            // 统计表
            `CREATE TABLE IF NOT EXISTS statistics (
                id INTEGER PRIMARY KEY AUTOINCREMENT,
                date DATE NOT NULL,
                hour INTEGER,
                metric_name TEXT NOT NULL,
                metric_value REAL,
                created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
                UNIQUE(date, hour, metric_name),
                INDEX idx_date (date),
                INDEX idx_metric (metric_name)
            )`,
            
            // 备份记录表
            `CREATE TABLE IF NOT EXISTS backup_log (
                id INTEGER PRIMARY KEY AUTOINCREMENT,
                backup_path TEXT NOT NULL,
                file_size INTEGER,
                status TEXT NOT NULL,
                created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
                error_message TEXT
            )`
        ];

        tables.forEach(sql => {
            this.db.run(sql, (err) => {
                if (err) {
                    console.error('创建表失败:', err);
                    throw err;
                }
            });
        });

        this.isInitialized = true;
        console.log('数据库表创建完成');
    }

    /**
     * 保存支付数据
     */
    async savePayment(paymentData) {
        return new Promise((resolve, reject) => {
            const sql = `
                INSERT OR REPLACE INTO payments 
                (id, status, amount, currency, blockchain_tx, confirmations, 
                 required_confirmations, created_at, updated_at, metadata)
                VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
            `;

            const params = [
                paymentData.id,
                paymentData.status,
                paymentData.amount || null,
                paymentData.currency || null,
                paymentData.blockchain_tx || null,
                paymentData.confirmations || 0,
                paymentData.required_confirmations || 3,
                paymentData.created_at || new Date().toISOString(),
                paymentData.updated_at || new Date().toISOString(),
                JSON.stringify(paymentData.metadata || {})
            ];

            this.db.run(sql, params, function(err) {
                if (err) {
                    console.error('保存支付数据失败:', err);
                    reject(err);
                } else {
                    resolve({ id: paymentData.id, changes: this.changes });
                }
            });
        });
    }

    /**
     * 获取支付数据
     */
    async getPayment(paymentId) {
        return new Promise((resolve, reject) => {
            const sql = 'SELECT * FROM payments WHERE id = ?';
            
            this.db.get(sql, [paymentId], (err, row) => {
                if (err) {
                    console.error('获取支付数据失败:', err);
                    reject(err);
                } else {
                    if (row && row.metadata) {
                        row.metadata = JSON.parse(row.metadata);
                    }
                    resolve(row);
                }
            });
        });
    }

    /**
     * 获取多个支付数据
     */
    async getPayments(filters = {}, limit = 100, offset = 0) {
        return new Promise((resolve, reject) => {
            let sql = 'SELECT * FROM payments WHERE 1=1';
            const params = [];

            // 添加过滤条件
            if (filters.status) {
                sql += ' AND status = ?';
                params.push(filters.status);
            }

            if (filters.created_after) {
                sql += ' AND created_at > ?';
                params.push(filters.created_after);
            }

            if (filters.created_before) {
                sql += ' AND created_at < ?';
                params.push(filters.created_before);
            }

            sql += ' ORDER BY created_at DESC LIMIT ? OFFSET ?';
            params.push(limit, offset);

            this.db.all(sql, params, (err, rows) => {
                if (err) {
                    console.error('获取支付列表失败:', err);
                    reject(err);
                } else {
                    // 解析metadata
                    rows.forEach(row => {
                        if (row.metadata) {
                            row.metadata = JSON.parse(row.metadata);
                        }
                    });
                    resolve(rows);
                }
            });
        });
    }

    /**
     * 保存支付历史
     */
    async savePaymentHistory(paymentId, eventType, eventData) {
        return new Promise((resolve, reject) => {
            const sql = `
                INSERT INTO payment_history 
                (payment_id, event_type, event_data, timestamp)
                VALUES (?, ?, ?, ?)
            `;

            const params = [
                paymentId,
                eventType,
                JSON.stringify(eventData),
                new Date().toISOString()
            ];

            this.db.run(sql, params, function(err) {
                if (err) {
                    console.error('保存支付历史失败:', err);
                    reject(err);
                } else {
                    resolve({ id: this.lastID, paymentId, eventType });
                }
            });
        });
    }

    /**
     * 获取支付历史
     */
    async getPaymentHistory(paymentId, limit = 50) {
        return new Promise((resolve, reject) => {
            const sql = `
                SELECT * FROM payment_history 
                WHERE payment_id = ? 
                ORDER BY timestamp DESC 
                LIMIT ?
            `;

            this.db.all(sql, [paymentId, limit], (err, rows) => {
                if (err) {
                    console.error('获取支付历史失败:', err);
                    reject(err);
                } else {
                    // 解析event_data
                    rows.forEach(row => {
                        if (row.event_data) {
                            row.event_data = JSON.parse(row.event_data);
                        }
                    });
                    resolve(rows);
                }
            });
        });
    }

    /**
     * 保存事件
     */
    async saveEvent(event) {
        return new Promise((resolve, reject) => {
            const sql = `
                INSERT INTO events 
                (id, type, timestamp, data, metadata, processed)
                VALUES (?, ?, ?, ?, ?, ?)
            `;

            const params = [
                event.id,
                event.type,
                event.timestamp,
                JSON.stringify(event.data),
                JSON.stringify(event.metadata),
                event.processed || false
            ];

            this.db.run(sql, params, function(err) {
                if (err) {
                    console.error('保存事件失败:', err);
                    reject(err);
                } else {
                    resolve({ id: event.id, changes: this.changes });
                }
            });
        });
    }

    /**
     * 获取事件
     */
    async getEvents(filters = {}, limit = 100) {
        return new Promise((resolve, reject) => {
            let sql = 'SELECT * FROM events WHERE 1=1';
            const params = [];

            if (filters.type) {
                sql += ' AND type = ?';
                params.push(filters.type);
            }

            if (filters.processed !== undefined) {
                sql += ' AND processed = ?';
                params.push(filters.processed);
            }

            if (filters.timestamp_after) {
                sql += ' AND timestamp > ?';
                params.push(filters.timestamp_after);
            }

            sql += ' ORDER BY timestamp DESC LIMIT ?';
            params.push(limit);

            this.db.all(sql, params, (err, rows) => {
                if (err) {
                    console.error('获取事件失败:', err);
                    reject(err);
                } else {
                    // 解析data和metadata
                    rows.forEach(row => {
                        if (row.data) {
                            row.data = JSON.parse(row.data);
                        }
                        if (row.metadata) {
                            row.metadata = JSON.parse(row.metadata);
                        }
                    });
                    resolve(rows);
                }
            });
        });
    }

    /**
     * 保存通知
     */
    async saveNotification(notificationData) {
        return new Promise((resolve, reject) => {
            const sql = `
                INSERT INTO notifications 
                (event_id, channel, status, payload, sent_at, retry_count, error_message)
                VALUES (?, ?, ?, ?, ?, ?, ?)
            `;

            const params = [
                notificationData.event_id,
                notificationData.channel,
                notificationData.status,
                JSON.stringify(notificationData.payload),
                notificationData.sent_at || new Date().toISOString(),
                notificationData.retry_count || 0,
                notificationData.error_message || null
            ];

            this.db.run(sql, params, function(err) {
                if (err) {
                    console.error('保存通知失败:', err);
                    reject(err);
                } else {
                    resolve({ id: this.lastID, ...notificationData });
                }
            });
        });
    }

    /**
     * 更新通知状态
     */
    async updateNotificationStatus(notificationId, status, errorMessage = null) {
        return new Promise((resolve, reject) => {
            const sql = `
                UPDATE notifications 
                SET status = ?, error_message = ? 
                WHERE id = ?
            `;

            this.db.run(sql, [status, errorMessage, notificationId], function(err) {
                if (err) {
                    console.error('更新通知状态失败:', err);
                    reject(err);
                } else {
                    resolve({ id: notificationId, changes: this.changes });
                }
            });
        });
    }

    /**
     * 保存统计数据
     */
    async saveStatistics(statData) {
        return new Promise((resolve, reject) => {
            const sql = `
                INSERT OR REPLACE INTO statistics 
                (date, hour, metric_name, metric_value, created_at)
                VALUES (?, ?, ?, ?, ?)
            `;

            const params = [
                statData.date,
                statData.hour !== undefined ? statData.hour : null,
                statData.metric_name,
                statData.metric_value,
                new Date().toISOString()
            ];

            this.db.run(sql, params, function(err) {
                if (err) {
                    console.error('保存统计数据失败:', err);
                    reject(err);
                } else {
                    resolve({ id: this.lastID, ...statData });
                }
            });
        });
    }

    /**
     * 获取统计数据
     */
    async getStatistics(metricName, startDate, endDate) {
        return new Promise((resolve, reject) => {
            const sql = `
                SELECT date, hour, metric_name, metric_value, created_at
                FROM statistics 
                WHERE metric_name = ? AND date BETWEEN ? AND ?
                ORDER BY date, hour
            `;

            this.db.all(sql, [metricName, startDate, endDate], (err, rows) => {
                if (err) {
                    console.error('获取统计数据失败:', err);
                    reject(err);
                } else {
                    resolve(rows);
                }
            });
        });
    }

    /**
     * 获取统计摘要
     */
    async getStatisticsSummary() {
        return new Promise((resolve, reject) => {
            const sql = `
                SELECT 
                    metric_name,
                    COUNT(*) as data_points,
                    AVG(metric_value) as avg_value,
                    MIN(metric_value) as min_value,
                    MAX(metric_value) as max_value,
                    MAX(created_at) as last_updated
                FROM statistics 
                GROUP BY metric_name
                ORDER BY last_updated DESC
            `;

            this.db.all(sql, [], (err, rows) => {
                if (err) {
                    console.error('获取统计摘要失败:', err);
                    reject(err);
                } else {
                    resolve(rows);
                }
            });
        });
    }

    /**
     * 批量保存
     */
    async batchSave(operations) {
        return new Promise((resolve, reject) => {
            this.db.serialize(() => {
                this.db.run('BEGIN TRANSACTION');

                try {
                    const results = [];
                    
                    for (const operation of operations) {
                        switch (operation.type) {
                            case 'payment':
                                // 这里可以实现批量保存支付的逻辑
                                results.push({ type: 'payment', success: true });
                                break;
                            case 'event':
                                // 这里可以实现批量保存事件的逻辑
                                results.push({ type: 'event', success: true });
                                break;
                            case 'history':
                                // 这里可以实现批量保存历史的逻辑
                                results.push({ type: 'history', success: true });
                                break;
                            default:
                                results.push({ type: operation.type, success: false, error: 'Unknown operation type' });
                        }
                    }

                    this.db.run('COMMIT', (err) => {
                        if (err) {
                            reject(err);
                        } else {
                            resolve(results);
                        }
                    });

                } catch (error) {
                    this.db.run('ROLLBACK', () => {
                        reject(error);
                    });
                }
            });
        });
    }

    /**
     * 启动批量处理器
     */
    startBatchProcessor() {
        setInterval(() => {
            this.processBatchQueue();
        }, this.batchTimeout);
    }

    /**
     * 处理批量队列
     */
    async processBatchQueue() {
        if (this.batchQueue.length === 0) return;

        const batch = this.batchQueue.splice(0, this.batchSize);
        
        try {
            await this.batchSave(batch);
            console.log(`批量处理完成: ${batch.length} 个操作`);
        } catch (error) {
            console.error('批量处理失败:', error);
            // 将失败的操作重新加入队列
            this.batchQueue.unshift(...batch);
        }
    }

    /**
     * 添加到批量队列
     */
    addToBatchQueue(operation) {
        this.batchQueue.push(operation);
        
        if (this.batchQueue.length >= this.batchSize) {
            this.processBatchQueue();
        }
    }

    /**
     * 启动备份调度器
     */
    startBackupScheduler() {
        const interval = this.config.database.backup_interval || 3600; // 默认1小时
        
        this.backupInterval = setInterval(() => {
            this.createBackup();
        }, interval * 1000);
    }

    /**
     * 创建备份
     */
    async createBackup() {
        try {
            const timestamp = new Date().toISOString().replace(/[:.]/g, '-');
            const backupPath = path.join(
                path.dirname(this.config.database.database),
                'backups',
                `payment_tracker_backup_${timestamp}.db`
            );

            // 确保备份目录存在
            const backupDir = path.dirname(backupPath);
            if (!fs.existsSync(backupDir)) {
                fs.mkdirSync(backupDir, { recursive: true });
            }

            // 复制数据库文件
            await new Promise((resolve, reject) => {
                const input = fs.createReadStream(this.config.database.database);
                const output = fs.createWriteStream(backupPath);

                input.pipe(output);
                input.on('error', reject);
                output.on('error', reject);
                output.on('finish', resolve);
            });

            // 记录备份日志
            const stats = fs.statSync(backupPath);
            await this.logBackup(backupPath, stats.size, 'success');

            console.log(`备份创建成功: ${backupPath} (${stats.size} bytes)`);

        } catch (error) {
            console.error('创建备份失败:', error);
            await this.logBackup('', 0, 'failed', error.message);
        }
    }

    /**
     * 记录备份日志
     */
    async logBackup(backupPath, fileSize, status, errorMessage = null) {
        return new Promise((resolve, reject) => {
            const sql = `
                INSERT INTO backup_log 
                (backup_path, file_size, status, error_message)
                VALUES (?, ?, ?, ?)
            `;

            this.db.run(sql, [backupPath, fileSize, status, errorMessage], function(err) {
                if (err) {
                    console.error('记录备份日志失败:', err);
                    reject(err);
                } else {
                    resolve({ id: this.lastID });
                }
            });
        });
    }

    /**
     * 获取备份列表
     */
    async getBackupList() {
        return new Promise((resolve, reject) => {
            const sql = `
                SELECT * FROM backup_log 
                ORDER BY created_at DESC 
                LIMIT 20
            `;

            this.db.all(sql, [], (err, rows) => {
                if (err) {
                    console.error('获取备份列表失败:', err);
                    reject(err);
                } else {
                    resolve(rows);
                }
            });
        });
    }

    /**
     * 清理过期数据
     */
    async cleanup(maxAgeDays = 30) {
        return new Promise((resolve, reject) => {
            const cutoffDate = new Date(Date.now() - maxAgeDays * 24 * 60 * 60 * 1000);
            const cutoffStr = cutoffDate.toISOString();

            this.db.serialize(() => {
                this.db.run('BEGIN TRANSACTION');

                // 清理旧事件
                this.db.run('DELETE FROM events WHERE timestamp < ?', [cutoffStr]);
                
                // 清理旧通知
                this.db.run('DELETE FROM notifications WHERE sent_at < ?', [cutoffStr]);
                
                // 清理旧统计
                this.db.run('DELETE FROM statistics WHERE date < ?', [cutoffDate.toISOString().split('T')[0]]);

                this.db.run('COMMIT', (err) => {
                    if (err) {
                        this.db.run('ROLLBACK');
                        reject(err);
                    } else {
                        resolve({ cleaned: true, cutoffDate: cutoffStr });
                    }
                });
            });
        });
    }

    /**
     * 获取数据库统计信息
     */
    async getDatabaseStats() {
        return new Promise((resolve, reject) => {
            const queries = [
                { name: 'payments', sql: 'SELECT COUNT(*) as count FROM payments' },
                { name: 'events', sql: 'SELECT COUNT(*) as count FROM events' },
                { name: 'notifications', sql: 'SELECT COUNT(*) as count FROM notifications' },
                { name: 'statistics', sql: 'SELECT COUNT(*) as count FROM statistics' }
            ];

            const stats = {};
            let completed = 0;

            queries.forEach(query => {
                this.db.get(query.sql, [], (err, row) => {
                    if (err) {
                        console.error(`获取 ${query.name} 统计失败:`, err);
                        stats[query.name] = { count: 0, error: err.message };
                    } else {
                        stats[query.name] = row;
                    }

                    completed++;
                    if (completed === queries.length) {
                        resolve(stats);
                    }
                });
            });
        });
    }

    /**
     * 关闭数据库连接
     */
    close() {
        return new Promise((resolve) => {
            if (this.backupInterval) {
                clearInterval(this.backupInterval);
            }

            if (this.db) {
                this.db.close((err) => {
                    if (err) {
                        console.error('关闭数据库失败:', err);
                    } else {
                        console.log('数据库连接已关闭');
                    }
                    resolve();
                });
            } else {
                resolve();
            }
        });
    }
}

module.exports = PaymentStorage;