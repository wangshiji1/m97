const http = require('http');

http.get('http://localhost:3000/api/analysis/report?containerType=20GP&status=正常', (res) => {
  let data = '';
  res.on('data', chunk => data += chunk);
  res.on('end', () => {
    console.log('API Status:', res.statusCode);
    const result = JSON.parse(data);
    console.log('Success:', result.success);
    console.log('Total Records:', result.totalRecords);
    console.log('Has Data:', result.hasData);
    console.log('Data Length:', result.data.length);
    if (result.data.length > 0) {
      console.log('First Item:', result.data[0]);
    }
  });
}).on('error', err => {
  console.error('Error:', err.message);
});
