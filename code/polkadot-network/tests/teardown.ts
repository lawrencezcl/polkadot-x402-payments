/**
 * Jest测试清理文件
 * 在所有测试完成后执行
 */

module.exports = async () => {
  console.log('🔧 执行全局测试清理...');
  
  // 清理定时器
  const timers = jest.getTimerCount();
  if (timers > 0) {
    console.log(`清理 ${timers} 个定时器`);
    jest.clearAllTimers();
  }
  
  // 强制垃圾回收（如果可用）
  if (global.gc) {
    console.log('执行垃圾回收...');
    global.gc();
  }
  
  // 等待一段时间确保所有异步操作完成
  await new Promise(resolve => setTimeout(resolve, 1000));
  
  console.log('✅ 全局测试清理完成');
};