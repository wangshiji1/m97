const http = require('http');

const testAPI = (path, name) => {
  return new Promise((resolve) => {
    http.get(`http://localhost:3000${path}`, (res) => {
      let data = '';
      res.on('data', chunk => data += chunk);
      res.on('end', () => {
        try {
          const result = JSON.parse(data);
          console.log(`✅ ${name}: Status ${res.statusCode}, Success: ${result.success}`);
          if (name === '预测API') {
            console.log(`   趋势: ${result.data?.trend?.total?.direction}, 预测天数: ${result.data?.forecast?.length}`);
            console.log(`   资源建议: ${result.data?.resourceSuggestions?.length}条`);
          } else if (name === '优化API') {
            console.log(`   建议: ${result.data?.suggestions?.length}条, 拥堵风险: ${result.data?.congestionRisk?.overallRisk}`);
          } else if (name === '日报API') {
            console.log(`   状态: ${result.data?.summary?.overallStatus}, 预警: ${result.data?.alerts?.length}条`);
          }
        } catch (e) {
          console.log(`❌ ${name}: Parse error`);
        }
        resolve();
      });
    }).on('error', err => {
      console.log(`❌ ${name}: ${err.message}`);
      resolve();
    });
  });
};

(async () => {
  await testAPI('/api/intelligence/prediction?days=7', '预测API');
  await testAPI('/api/intelligence/yard-optimization', '优化API');
  await testAPI('/api/intelligence/daily-report', '日报API');
  await testAPI('/api/intelligence/report-history', '历史日报API');
  console.log('\n🚀 所有API测试完成!');
})();
