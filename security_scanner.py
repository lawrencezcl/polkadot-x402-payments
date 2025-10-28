#!/usr/bin/env python3
"""
X402支付系统安全渗透测试脚本
执行全面的安全扫描和渗透测试
"""

import requests
import json
import time
import urllib.parse
from datetime import datetime
import re
import ssl
import socket

class SecurityScanner:
    def __init__(self, target_url):
        self.target_url = target_url.rstrip('/')
        self.session = requests.Session()
        self.session.headers.update({
            'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/91.0.4472.124 Safari/537.36'
        })
        self.results = {
            'timestamp': datetime.now().isoformat(),
            'target': target_url,
            'vulnerabilities': [],
            'security_headers': {},
            'ssl_info': {},
            'directory_scan': {},
            'api_tests': {},
            'xss_tests': {},
            'sql_injection_tests': {},
            'recommendations': []
        }

    def check_security_headers(self):
        """检查安全头配置"""
        print("[*] 检查安全头配置...")
        
        try:
            response = self.session.get(self.target_url)
            headers = response.headers
            
            security_headers = {
                'X-Frame-Options': headers.get('X-Frame-Options'),
                'X-XSS-Protection': headers.get('X-XSS-Protection'),
                'X-Content-Type-Options': headers.get('X-Content-Type-Options'),
                'Strict-Transport-Security': headers.get('Strict-Transport-Security'),
                'Content-Security-Policy': headers.get('Content-Security-Policy'),
                'Referrer-Policy': headers.get('Referrer-Policy'),
                'Permissions-Policy': headers.get('Permissions-Policy')
            }
            
            self.results['security_headers'] = security_headers
            
            # 检查缺失的安全头
            missing_headers = []
            for header, value in security_headers.items():
                if not value:
                    missing_headers.append(header)
                    self.results['vulnerabilities'].append({
                        'type': 'missing_security_header',
                        'severity': 'medium',
                        'header': header,
                        'description': f'缺少安全头: {header}',
                        'recommendation': f'添加 {header} 安全头'
                    })
            
            if missing_headers:
                print(f"    ❌ 缺少安全头: {', '.join(missing_headers)}")
            else:
                print("    ✅ 安全头配置完整")
                
        except Exception as e:
            print(f"    ❌ 检查安全头失败: {e}")

    def check_ssl_configuration(self):
        """检查SSL/TLS配置"""
        print("[*] 检查SSL配置...")
        
        try:
            if self.target_url.startswith('https://'):
                hostname = self.target_url.replace('https://', '').split('/')[0]
                
                # 获取SSL证书信息
                context = ssl.create_default_context()
                with socket.create_connection((hostname, 443), timeout=10) as sock:
                    with context.wrap_socket(sock, server_hostname=hostname) as ssock:
                        cert = ssock.getpeercert()
                        
                        ssl_info = {
                            'subject': dict(x[0] for x in cert['subject']),
                            'issuer': dict(x[0] for x in cert['issuer']),
                            'version': cert['version'],
                            'serial_number': cert['serialNumber'],
                            'not_before': cert['notBefore'],
                            'not_after': cert['notAfter']
                        }
                        
                        self.results['ssl_info'] = ssl_info
                        
                        # 检查证书有效期
                        from datetime import datetime
                        not_after = datetime.strptime(cert['notAfter'], '%b %d %H:%M:%S %Y %Z')
                        days_until_expiry = (not_after - datetime.now()).days
                        
                        if days_until_expiry < 30:
                            self.results['vulnerabilities'].append({
                                'type': 'ssl_certificate_expiring',
                                'severity': 'high',
                                'description': f'SSL证书即将过期 ({days_until_expiry}天)',
                                'recommendation': '更新SSL证书'
                            })
                            print(f"    ⚠️ SSL证书即将过期 ({days_until_expiry}天)")
                        else:
                            print(f"    ✅ SSL证书有效期正常 ({days_until_expiry}天)")
                            
        except Exception as e:
            print(f"    ❌ SSL检查失败: {e}")

    def directory_bruteforce(self):
        """目录暴力破解"""
        print("[*] 执行目录扫描...")
        
        common_dirs = [
            'admin', 'api', 'auth', 'login', 'dashboard', 'config',
            'assets', 'static', 'css', 'js', 'images', 'uploads',
            'backup', 'test', 'dev', 'staging', 'prod', 'database',
            '.git', '.env', 'robots.txt', 'sitemap.xml', 'crossdomain.xml',
            'package.json', 'composer.json', 'web.config', '.htaccess'
        ]
        
        found_dirs = {}
        
        for directory in common_dirs:
            try:
                url = f"{self.target_url}/{directory}"
                response = self.session.get(url, timeout=5)
                
                if response.status_code == 200:
                    found_dirs[directory] = {
                        'status_code': response.status_code,
                        'content_type': response.headers.get('content-type', ''),
                        'content_length': len(response.content)
                    }
                    
                    # 检查敏感目录
                    sensitive_dirs = ['.git', '.env', 'admin', 'config', 'backup', 'database']
                    if directory in sensitive_dirs:
                        self.results['vulnerabilities'].append({
                            'type': 'sensitive_directory_exposed',
                            'severity': 'high',
                            'directory': directory,
                            'description': f'敏感目录可访问: {directory}',
                            'recommendation': f'限制访问 {directory} 目录'
                        })
                        print(f"    ❌ 发现敏感目录: {directory}")
                    else:
                        print(f"    📁 发现目录: {directory}")
                        
                time.sleep(0.1)  # 避免请求过快
                
            except Exception as e:
                continue
        
        self.results['directory_scan'] = found_dirs

    def test_xss(self):
        """测试XSS漏洞"""
        print("[*] 测试XSS漏洞...")
        
        xss_payloads = [
            '<script>alert("XSS")</script>',
            '"><script>alert("XSS")</script>',
            "javascript:alert('XSS')",
            '<img src=x onerror=alert("XSS")>',
            '<svg onload=alert("XSS")>',
            "';alert('XSS');//"
        ]
        
        xss_results = {}
        
        # 测试GET参数
        for payload in xss_payloads:
            try:
                test_url = f"{self.target_url}/search?q={urllib.parse.quote(payload)}"
                response = self.session.get(test_url)
                
                if payload in response.text and '<script>' in response.text:
                    xss_results[payload] = 'possible_xss'
                    self.results['vulnerabilities'].append({
                        'type': 'potential_xss',
                        'severity': 'medium',
                        'payload': payload,
                        'description': '可能的XSS漏洞',
                        'recommendation': '对用户输入进行适当的转义和验证'
                    })
                    print(f"    ⚠️ 发现可能的XSS: {payload[:50]}...")
                    
            except Exception as e:
                continue
        
        self.results['xss_tests'] = xss_results

    def test_sql_injection(self):
        """测试SQL注入"""
        print("[*] 测试SQL注入漏洞...")
        
        sql_payloads = [
            "' OR '1'='1",
            "' OR 1=1--",
            "' UNION SELECT NULL--",
            "'; DROP TABLE users;--",
            "' OR 'a'='a",
            "1' AND (SELECT COUNT(*) FROM INFORMATION_SCHEMA.TABLES)>0--"
        ]
        
        sql_results = {}
        
        for payload in sql_payloads:
            try:
                test_url = f"{self.target_url}/api/search?id={urllib.parse.quote(payload)}"
                response = self.session.get(test_url)
                
                # 检查错误信息中是否包含SQL错误
                sql_errors = [
                    'mysql_fetch_array',
                    'ORA-00933',
                    'Microsoft Access Driver',
                    'PostgreSQL query failed',
                    'SQLite',
                    'sqlite_master'
                ]
                
                for error in sql_errors:
                    if error.lower() in response.text.lower():
                        sql_results[payload] = 'sql_error_detected'
                        self.results['vulnerabilities'].append({
                            'type': 'sql_injection',
                            'severity': 'high',
                            'payload': payload,
                            'description': '可能的SQL注入漏洞',
                            'recommendation': '使用参数化查询，避免SQL注入'
                        })
                        print(f"    ❌ 发现可能的SQL注入: {payload[:30]}...")
                        break
                        
            except Exception as e:
                continue
        
        self.results['sql_injection_tests'] = sql_results

    def test_api_endpoints(self):
        """测试API端点"""
        print("[*] 测试API端点...")
        
        api_endpoints = [
            '/api/auth/login',
            '/api/auth/register',
            '/api/users',
            '/api/admin',
            '/api/config',
            '/api/health',
            '/api/status',
            '/api/debug',
            '/api/test'
        ]
        
        api_results = {}
        
        for endpoint in api_endpoints:
            try:
                url = f"{self.target_url}{endpoint}"
                
                # 测试GET请求
                get_response = self.session.get(url, timeout=5)
                api_results[endpoint] = {
                    'get': {
                        'status_code': get_response.status_code,
                        'content_length': len(get_response.content),
                        'content_type': get_response.headers.get('content-type', '')
                    }
                }
                
                # 测试POST请求
                post_data = {'test': 'data'}
                post_response = self.session.post(url, json=post_data, timeout=5)
                api_results[endpoint]['post'] = {
                    'status_code': post_response.status_code,
                    'content_length': len(post_response.content)
                }
                
                # 检查是否返回敏感信息
                if get_response.status_code == 200:
                    sensitive_keywords = ['password', 'secret', 'key', 'token', 'config']
                    content = get_response.text.lower()
                    for keyword in sensitive_keywords:
                        if keyword in content:
                            self.results['vulnerabilities'].append({
                                'type': 'sensitive_data_exposure',
                                'severity': 'medium',
                                'endpoint': endpoint,
                                'description': f'API端点可能暴露敏感信息: {keyword}',
                                'recommendation': '移除或加密敏感信息'
                            })
                            print(f"    ⚠️ API端点可能暴露敏感信息: {endpoint}")
                            break
                            
                time.sleep(0.1)
                
            except Exception as e:
                continue
        
        self.results['api_tests'] = api_results

    def generate_recommendations(self):
        """生成安全建议"""
        print("[*] 生成安全建议...")
        
        recommendations = [
            {
                'category': '安全头配置',
                'items': [
                    '添加X-Frame-Options头防止点击劫持',
                    '配置Content-Security-Policy限制资源加载',
                    '启用X-XSS-Protection头',
                    '设置Strict-Transport-Security强制HTTPS',
                    '配置X-Content-Type-Options防止MIME类型嗅探'
                ]
            },
            {
                'category': '访问控制',
                'items': [
                    '限制敏感目录的访问权限',
                    '实施基于角色的访问控制(RBAC)',
                    '配置API访问速率限制',
                    '启用多因素认证(MFA)',
                    '实施会话管理最佳实践'
                ]
            },
            {
                'category': '输入验证',
                'items': [
                    '对所有用户输入进行严格验证',
                    '使用参数化查询防止SQL注入',
                    '对输出进行适当的编码和转义',
                    '实施文件上传安全检查',
                    '验证API请求的数据格式'
                ]
            },
            {
                'category': '数据保护',
                'items': [
                    '对敏感数据进行加密存储',
                    '使用HTTPS保护数据传输',
                    '实施数据脱敏策略',
                    '配置安全的会话管理',
                    '定期备份重要数据'
                ]
            },
            {
                'category': '监控和日志',
                'items': [
                    '启用安全事件日志记录',
                    '实施实时安全监控',
                    '配置异常行为检测',
                    '建立安全事件响应流程',
                    '定期进行安全审计'
                ]
            }
        ]
        
        self.results['recommendations'] = recommendations

    def run_scan(self):
        """执行完整的安全扫描"""
        print(f"开始对 {self.target_url} 进行安全扫描...")
        print("=" * 60)
        
        self.check_security_headers()
        self.check_ssl_configuration()
        self.directory_bruteforce()
        self.test_xss()
        self.test_sql_injection()
        self.test_api_endpoints()
        self.generate_recommendations()
        
        print("=" * 60)
        print("安全扫描完成!")
        
        return self.results

def main():
    target = "https://lwh7x14jvxze.space.minimaxi.com"
    scanner = SecurityScanner(target)
    results = scanner.run_scan()
    
    # 保存结果到文件
    with open('/workspace/security_scan_results.json', 'w', encoding='utf-8') as f:
        json.dump(results, f, indent=2, ensure_ascii=False)
    
    print(f"\n扫描结果已保存到: /workspace/security_scan_results.json")
    
    # 统计漏洞数量
    vuln_count = len(results['vulnerabilities'])
    print(f"\n发现漏洞总数: {vuln_count}")
    
    # 按严重程度分类
    severity_counts = {'high': 0, 'medium': 0, 'low': 0}
    for vuln in results['vulnerabilities']:
        severity = vuln.get('severity', 'low')
        severity_counts[severity] += 1
    
    print(f"高危漏洞: {severity_counts['high']}")
    print(f"中危漏洞: {severity_counts['medium']}")
    print(f"低危漏洞: {severity_counts['low']}")

if __name__ == "__main__":
    main()