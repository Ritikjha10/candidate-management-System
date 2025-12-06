const express = require('express');
const mongoose = require('mongoose');
const path = require('path');
const cors = require('cors');

const Book = require('./models/Books');
const Member = require('./models/Member');
const Issue = require('./models/Issue');

const app = express();

// ====== CONFIG ======
app.use(express.json());
app.use(cors());
app.use(express.static(path.join(__dirname, 'public')));

// ====== MONGODB CONNECTION ======
mongoose
  .connect('mongodb://localhost:27017/librarymanagement')
  .then(() => console.log('✅ MongoDB connected'))
  .catch(err => console.error('MongoDB connection error:', err));

// ====== BOOK ROUTES ======

// Get all books (with optional search)
app.get('/api/books', async (req, res) => {
  try {
    const { q } = req.query;  // search query
    let filter = {};
    if (q) {
      const regex = new RegExp(q, 'i');
      filter = { $or: [{ title: regex }, { author: regex }, { category: regex }] };
    }
    const books = await Book.find(filter).sort({ createdAt: -1 });
    res.json(books);
  } catch (err) {
    res.status(500).json({ error: 'Failed to fetch books' });
  }
});

// Add a new book
app.post('/api/books', async (req, res) => {
  try {
    const { title, author, category, copiesTotal } = req.body;

    const book = new Book({
      title,
      author,
      category,
      copiesTotal,
      copiesAvailable: copiesTotal
    });

    const saved = await book.save();
    console.log('Book added:', saved._id);
    res.status(201).json(saved);
  } catch (err) {
    console.error('Error adding book:', err);
    res.status(400).json({ error: 'Failed to add book', details: err.message });
  }
});

// Update a book
app.put('/api/books/:id', async (req, res) => {
  try {
    const { title, author, category, copiesTotal, copiesAvailable } = req.body;

    const updated = await Book.findByIdAndUpdate(
      req.params.id,
      { title, author, category, copiesTotal, copiesAvailable },
      { new: true }
    );

    if (!updated) return res.status(404).json({ error: 'Book not found' });
    res.json(updated);
  } catch (err) {
    res.status(400).json({ error: 'Failed to update book' });
  }
});

// Delete a book
app.delete('/api/books/:id', async (req, res) => {
  try {
    const deleted = await Book.findByIdAndDelete(req.params.id);
    if (!deleted) return res.status(404).json({ error: 'Book not found' });
    console.log('Book deleted:', req.params.id);
    res.json({ message: 'Book deleted' });
  } catch (err) {
    console.error('Error deleting book:', err);
    res.status(400).json({ error: 'Failed to delete book', details: err.message });
  }
});

// ====== MEMBER ROUTES ======

// Get all members
app.get('/api/members', async (req, res) => {
  try {
    const members = await Member.find().sort({ createdAt: -1 });
    res.json(members);
  } catch (err) {
    res.status(500).json({ error: 'Failed to fetch members' });
  }
});

// Add member
app.post('/api/members', async (req, res) => {
  try {
    const { name, email, phone } = req.body;
    const member = new Member({ name, email, phone });
    const saved = await member.save();
    console.log('Member added:', saved._id);
    res.status(201).json(saved);
  } catch (err) {
    console.error('Error adding member:', err);
    res.status(400).json({ error: 'Failed to add member', details: err.message });
  }
});

// Delete a member
app.delete('/api/members/:id', async (req, res) => {
  try {
    const deleted = await Member.findByIdAndDelete(req.params.id);
    if (!deleted) return res.status(404).json({ error: 'Member not found' });
    console.log('Member deleted:', req.params.id);
    res.json({ message: 'Member deleted' });
  } catch (err) {
    console.error('Error deleting member:', err);
    res.status(400).json({ error: 'Failed to delete member', details: err.message });
  }
});

// ====== ISSUE / RETURN ROUTES ======

// Issue a book
app.post('/api/issues', async (req, res) => {
  try {
    const { bookId, memberId, days } = req.body;

    const book = await Book.findById(bookId);
    if (!book) return res.status(404).json({ error: 'Book not found' });
    if (book.copiesAvailable <= 0) {
      return res.status(400).json({ error: 'No copies available' });
    }

    const member = await Member.findById(memberId);
    if (!member) return res.status(404).json({ error: 'Member not found' });

    const dueDate = new Date();
    dueDate.setDate(dueDate.getDate() + (days || 14));

    const issue = new Issue({
      book: bookId,
      member: memberId,
      dueDate
    });

    book.copiesAvailable -= 1;
    await book.save();
    const savedIssue = await issue.save();

    res.status(201).json(savedIssue);
  } catch (err) {
    console.error(err);
    res.status(400).json({ error: 'Failed to issue book' });
  }
});

// Return a book
app.post('/api/issues/:id/return', async (req, res) => {
  try {
    const issue = await Issue.findById(req.params.id).populate('book');
    if (!issue) return res.status(404).json({ error: 'Issue record not found' });
    if (issue.status === 'RETURNED') {
      return res.status(400).json({ error: 'Book already returned' });
    }

    issue.status = 'RETURNED';
    issue.returnDate = new Date();
    await issue.save();

    const book = await Book.findById(issue.book._id);
    book.copiesAvailable += 1;
    await book.save();

    res.json(issue);
  } catch (err) {
    res.status(400).json({ error: 'Failed to return book' });
  }
});

// List all issues
app.get('/api/issues', async (req, res) => {
  try {
    const issues = await Issue.find()
      .populate('book')
      .populate('member')
      .sort({ createdAt: -1 });

    res.json(issues);
  } catch (err) {
    res.status(500).json({ error: 'Failed to fetch issues' });
  }
});

// ====== DATABASE VIEWER (for debugging) ======
app.get('/api/db-stats', async (req, res) => {
  try {
    const bookCount = await Book.countDocuments();
    const memberCount = await Member.countDocuments();
    const issueCount = await Issue.countDocuments();
    const activeIssues = await Issue.countDocuments({ status: 'ISSUED' });

    res.json({
      books: bookCount,
      members: memberCount,
      totalIssues: issueCount,
      activeIssues: activeIssues,
      database: 'librarydb'
    });
  } catch (err) {
    res.status(500).json({ error: 'Failed to fetch database stats' });
  }
});

// ====== START SERVER ======
const PORT = process.env.PORT || 5000;
const server = app.listen(PORT, () => {
  console.log(`🚀 Server running on port ${PORT}`);
});

server.on('error', (err) => {
  if (err && err.code === 'EADDRINUSE') {
    console.error(`Port ${PORT} is already in use. Kill the process using the port or set PORT env var and retry.`);
    process.exit(1);
  } else {
    console.error('Server error:', err);
    process.exit(1);
  }
});