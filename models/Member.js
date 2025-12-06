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
  }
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

module.exports = mongoose.model('Member', memberSchema);
