const mongoose = require('mongoose');

const memberSchema = new mongoose.Schema({
  _id: {
    type: String
  },
  name: {
    type: String,
    required: true,
    trim: true
  },
  email: {
    type: String,
    trim: true
  },
  phone: {
    type: String,
    trim: true
  },
  issuedBooks: [
    {
      bookId: {
        type: mongoose.Schema.Types.ObjectId,
        ref: 'Book',
        required: true
      },
      issueDate: {
        type: Date,
        default: Date.now
      },
      returnDate: {
        type: Date
      }
    }
  ]
}, { 
  timestamps: true,
  _id: false  // Disable auto _id generation
});

// Generate custom ID before saving
memberSchema.pre('save', async function(next) {
  if (this._id) return next(); // If ID already set, skip
  
  try {
    // Find all members and get the one with highest ID
    const members = await this.constructor.find({}).select('_id').lean();
    
    let maxNumber = 0;
    members.forEach(member => {
      if (member._id && typeof member._id === 'string' && member._id.startsWith('M')) {
        const num = parseInt(member._id.substring(1));
        if (!isNaN(num) && num > maxNumber) {
          maxNumber = num;
        }
      }
    });
    
    // Format as M00001, M00002, etc.
    this._id = 'M' + String(maxNumber + 1).padStart(5, '0');
    next();
  } catch (error) {
    console.error('Error generating member ID:', error);
    next(error);
  }
});

// Add a method to issue a book
memberSchema.methods.issueBook = async function(bookId) {
  try {
    // Check if the book is already issued
    const isAlreadyIssued = this.issuedBooks.some(book => book.bookId.toString() === bookId.toString());
    if (isAlreadyIssued) {
      throw new Error('Book is already issued to this member.');
    }

    // Add the book to issuedBooks
    this.issuedBooks.push({ bookId });
    await this.save();
  } catch (error) {
    console.error('Error issuing book:', error);
    throw error;
  }
};

module.exports = mongoose.model('Member', memberSchema);
