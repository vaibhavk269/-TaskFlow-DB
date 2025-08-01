// index.js

require('dotenv').config();
const express = require('express');
const mongoose = require('mongoose');
const helmet = require('helmet');
const cors = require('cors');
const morgan = require('morgan');

const app = express();

app.use(helmet());
app.use(cors());
app.use(express.json());
app.use(morgan('combined'));

// Connect to MongoDB Atlas
mongoose.connect(process.env.MONGODB_URI, {
  useNewUrlParser: true, useUnifiedTopology: true
})
.then(() => console.log('Connected to MongoDB Atlas'))
.catch(err => {
  console.error('MongoDB connection error', err);
  process.exit(1);
});

// Task schema & model
const taskSchema = new mongoose.Schema({
  title: {
    type: String,
    required: [true, 'Title is required'],
    trim: true,
    minlength: [1, 'Title must not be empty']
  },
  description: { type: String, default: '' },
  completed: { type: Boolean, default: false }
}, { timestamps: true });

const Task = mongoose.model('Task', taskSchema);

// Async handler wrapper
const asyncHandler = fn => (req, res, next) => {
  Promise.resolve(fn(req, res, next)).catch(next);
};

// Routes
app.get('/api/tasks', asyncHandler(async (req, res) => {
  const tasks = await Task.find().lean();
  res.json(tasks);
}));

app.get('/api/tasks/:id', asyncHandler(async (req, res, next) => {
  const { id } = req.params;
  if (!mongoose.Types.ObjectId.isValid(id)) {
    return res.status(400).json({ error: 'Invalid task ID' });
  }
  const task = await Task.findById(id).lean();
  if (!task) return res.status(404).json({ error: 'Task not found' });
  res.json(task);
}));

app.post('/api/tasks', asyncHandler(async (req, res, next) => {
  const task = new Task(req.body);
  await task.validate();
  const saved = await task.save();
  res.status(201).json(saved);
}));

app.put('/api/tasks/:id', asyncHandler(async (req, res, next) => {
  const { id } = req.params;
  if (!mongoose.Types.ObjectId.isValid(id)) {
    return res.status(400).json({ error: 'Invalid task ID' });
  }
  const updated = await Task.findByIdAndUpdate(id, req.body, {
    new: true,
    runValidators: true,
    context: 'query'
  });
  if (!updated) return res.status(404).json({ error: 'Task not found' });
  res.json(updated);
}));

app.delete('/api/tasks/:id', asyncHandler(async (req, res, next) => {
  const { id } = req.params;
  if (!mongoose.Types.ObjectId.isValid(id)) {
    return res.status(400).json({ error: 'Invalid task ID' });
  }
  const deleted = await Task.findByIdAndDelete(id);
  if (!deleted) return res.status(404).json({ error: 'Task not found' });
  res.status(204).send();
}));

// Global error handler
app.use((err, req, res, next) => {
  console.error(err);
  if (err.name === 'ValidationError') {
    const messages = Object.values(err.errors).map(e => e.message);
    return res.status(400).json({ errors: messages });
  }
  res.status(err.status || 500).json({ error: err.message || 'Internal Server Error' });
});

// Health check
app.get('/health', (req, res) => res.json({ status: 'ok' }));

const port = process.env.PORT || 4000;
app.listen(port, () => console.log(`TaskFlow Lite API running on port ${port}`));
