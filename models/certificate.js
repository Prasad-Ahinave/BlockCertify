const mongoose = require('mongoose');
const Schema = mongoose.Schema;

const CertificateSchema = new Schema({
    studentName: {
        type: String,
        required: true
    },
    course: {
        type: String,
        required: true
    },
    issueDate: {
        type: String,
        required: true
    },
    // The "miner" (issuer) who approved this certificate [cite: 24]
    issuerId: {
        type: Schema.Types.ObjectId,
        ref: 'User'
    },
    // Essential for verification [cite: 195]
    signature: {
        type: String,
        required: true,
        unique: true
    },
    isRevoked: {
        type: Boolean,
        default: false
    }
});

module.exports = mongoose.model('Certificate', CertificateSchema);