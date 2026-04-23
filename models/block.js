const mongoose = require('mongoose');
const Schema = mongoose.Schema;

const BlockSchema = new Schema({
    index: {
        type: Number,
        required: true
    },
    timestamp: {
        type: String,
        required: true
    },
    // The "data" field stores the certificate details
    data: {
        studentName: String,
        course: String,
        issueDate: String,
        signature: String // The file hash
    },
    previousHash: {
        type: String,
        required: true
    },
    hash: {
        type: String,
        required: true,
        unique: true
    }
});

module.exports = mongoose.model('BlockModel', BlockSchema);