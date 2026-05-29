const express = require('express');
const cors = require('cors');
const dataRoutes = require('./routes/dataRoutes');
const analysisRoutes = require('./routes/analysisRoutes');
const intelligenceRoutes = require('./routes/intelligenceRoutes');

const app = express();
const PORT = process.env.PORT || 3000;

app.use(cors());
app.use(express.json());

app.use('/api/data', dataRoutes);
app.use('/api/analysis', analysisRoutes);
app.use('/api/intelligence', intelligenceRoutes);

app.get('/', (req, res) => {
  res.json({ message: '集装箱流转分析平台 API' });
});

app.listen(PORT, () => {
  console.log(`服务器运行在 http://localhost:${PORT}`);
});
