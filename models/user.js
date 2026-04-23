const mongoose = require('mongoose');
const Schema = mongoose.Schema;
const passportLocalMongoose = require('passport-local-mongoose');

const UserSchema = new Schema({
    email: {
        type: String,
        required: true,
        unique: true
    },
    // Roles define if they are Admin, Miner (Issuer), or Student (Verifier) [cite: 88]
    role: {
        type: String,
        enum: ['admin', 'miner', 'student'], 
        default: 'student'
    }
});

// This plugin adds username & password fields automatically and handles hashing
UserSchema.plugin(passportLocalMongoose);

module.exports = mongoose.model('User', UserSchema);