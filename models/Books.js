const mongoose = require('mongoose');

const bookSchema = new mongoose.Schema({
  _id: {
    type: String
  },
  title: {
    type: String,
    required: true,
    trim: true
  },
  author: {
    type: String,
    default: 'Unknown'
  },
  category: {
    type: String,
    default: 'General'
  },
  copiesTotal: {
    type: Number,
    default: 1,
    min: 1
  },
  copiesAvailable: {
    type: Number,
    default: 1,
    min: 0
  }
}, { 
  timestamps: true,
  _id: false  // Disable auto _id generation
});

// Generate custom ID before saving
bookSchema.pre('save', async function(next) {
  if (this._id) return next(); // If ID already set, skip
  
  try {
    // Find all books and get the one with highest ID
    const books = await this.constructor.find({}).select('_id').lean();
    
    let maxNumber = 0;
    books.forEach(book => {
      if (book._id && typeof book._id === 'string' && book._id.startsWith('B')) {
        const num = parseInt(book._id.substring(1));
        if (!isNaN(num) && num > maxNumber) {
          maxNumber = num;
        }
      }
    });
    
    // Format as B00001, B00002, etc.
    this._id = 'B' + String(maxNumber + 1).padStart(5, '0');
    next();
  } catch (error) {
    console.error('Error generating book ID:', error);
    next(error);
  }
});

module.exports = mongoose.model('Book', bookSchema);
