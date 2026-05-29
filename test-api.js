const http = require('http');

http.get('http://localhost:3000/api/analysis/dashboard', (res) => {
  let data = '';
  res.on('data', chunk => data += chunk);
  res.on('end', () => {
    console.log('API Status:', res.statusCode);
    const result = JSON.parse(data);
    console.log('Success:', result.success);
    console.log('Summary:', result.data.summary);
  });
}).on('error', err => {
  console.error('Error:', err.message);
});
