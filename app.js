// app.js
require("dotenv").config();
const express = require("express");
const path = require("path");
const mongoose = require("mongoose");
const ejsMate = require("ejs-mate");
const multer = require("multer"); // Handles file uploads
const crypto = require("crypto"); // Built-in Node module for hashing
const fs = require("fs"); // File system module
const { Blockchain, Block } = require("./blockchain"); // Import your blockchain logic
const BlockModel = require('./models/block');

// Initialize App
const app = express();
const upload = multer({ dest: 'uploads/' }); // Temporary folder for uploads

// Initialize Blockchain (In a real app, this would load from DB)
// Initialize Blockchain
let blockCertifyChain = new Blockchain();

// Load chain from DB when server starts
async function initializeChain() {
    const blocks = await BlockModel.find({}).sort({ index: 1 });
    if (blocks.length > 0) {
        blockCertifyChain.chain = blocks;
        console.log("Blockchain loaded from Database:", blocks.length, "blocks.");
    } else {
        // If DB is empty, save the Genesis Block
        const genesisBlock = blockCertifyChain.chain[0];
        const newBlock = new BlockModel({
            index: genesisBlock.index,
            timestamp: genesisBlock.timestamp,
            data: genesisBlock.data, // "Genesis Block"
            previousHash: genesisBlock.previousHash,
            hash: genesisBlock.hash
        });
        await newBlock.save();
        console.log("Genesis Block created in Database.");
    }
}
// Call this function
initializeChain();

// Database Connection
mongoose.connect('mongodb://127.0.0.1:27017/blockCertify')
    .then(() => console.log("Database Connected"))
    .catch(err => console.log("DB Connection Error:", err));

// Configuration
app.engine("ejs", ejsMate);
app.set("view engine", "ejs");
app.set("views", path.join(__dirname, "views"));
app.use(express.static(path.join(__dirname, "public")));
app.use(express.urlencoded({ extended: true }));

// --- ROUTES ---

// 1. Home Route
app.get("/", (req, res) => {
    res.render("home");
});

// 2. Verify Page (GET)
app.get("/verify", (req, res) => {
    res.render("verify");
});

// 3. Verify Logic (POST)
app.post("/verify", upload.single('certificate'), (req, res) => {
    if (!req.file) {
        return res.render("verify", { result: { isValid: false, message: "No file uploaded." } });
    }

    // Read the file and calculate its SHA256 hash
    const fileBuffer = fs.readFileSync(req.file.path);
    const hashSum = crypto.createHash('sha256');
    hashSum.update(fileBuffer);
    const hexHash = hashSum.digest('hex');

    // Remove the file after hashing (cleanup)
    fs.unlinkSync(req.file.path);

    // SEARCH THE BLOCKCHAIN
    // We loop through the chain to see if this hash exists in any block's data
    let foundCert = null;
    let isValid = false;

    // (Note: Index 0 is Genesis block, so we start at 1)
    for (let i = 1; i < blockCertifyChain.chain.length; i++) {
        const block = blockCertifyChain.chain[i];
        if (block.data.signature === hexHash) {
            foundCert = block.data;
            isValid = true;
            break;
        }
    }

    if (isValid) {
        res.render("verify", { 
            result: { 
                isValid: true, 
                message: "Certificate is Trusted!", 
                hash: hexHash,
                certificate: foundCert
            } 
        });
    } else {
        res.render("verify", { 
            result: { 
                isValid: false, 
                message: "Certificate NOT Found on Blockchain.",
                hash: hexHash 
            } 
        });
    }
});


// 4. Blockchain Explorer 
app.get("/blockchain", (req, res) => {
    // Instead of res.json, we render the 'blockchain.ejs' file
    // We pass the blockchain data ('chain') to the view
    res.render("blockchain", { chain: blockCertifyChain.chain });
});

app.listen(3000, () => {
    console.log("Serving BlockCertify on port 3000");
});


// 5. Render the Issue Page (GET)
app.get("/issue", (req, res) => {
    res.render("issue");
});

// 6. My Certificates Route (Search by Name)
app.get("/my-certificates", async (req, res) => {
    try {
        const searchName = req.query.name; // Get the name from the search bar
        let userCertificates = [];

        // If the user typed a name, search the MongoDB database for it
        if (searchName) {
            userCertificates = await BlockModel.find({
                "data.studentName": { $regex: new RegExp(searchName, "i") } // "i" makes it case-insensitive
            });
        }

        // Send the data to the frontend
        res.render("my-certificates", { 
            certificates: userCertificates, 
            searchName: searchName 
        });
    } catch (err) {
        console.error(err);
        res.send("Error loading certificates.");
    }
});

// 7. Handle Issuing (POST)
app.post("/issue", upload.single('certificate'), async (req, res) => {
    if (!req.file) {
        return res.send("Error: No file uploaded.");
    }

    try {
        // Calculate the Hash of the uploaded file
        const fileBuffer = fs.readFileSync(req.file.path);
        const hashSum = crypto.createHash('sha256');
        hashSum.update(fileBuffer);
        const hexHash = hashSum.digest('hex');

        // --- THE BULLETPROOF FIX: CHECK FOR DUPLICATES IN DATABASE ---
        // This looks to see if a block with this document signature already exists
        const existingBlock = await BlockModel.findOne({ "data.signature": hexHash });

        if (existingBlock) {
            // Cleanup the file
            if (fs.existsSync(req.file.path)) {
                fs.unlinkSync(req.file.path);
            }
            // Stop the process and tell the user it's a duplicate
            return res.send(`
                <div style="font-family: sans-serif; text-align: center; margin-top: 50px;">
                    <h2 style="color: red;">Duplicate Block Blocked!</h2>
                    <p>This exact certificate has already been issued on the blockchain.</p>
                    <a href="/issue" style="padding: 10px 20px; background: #0d6efd; color: white; text-decoration: none; border-radius: 5px;">Go Back</a>
                </div>
            `);
        }
        // -------------------------------------------------------------

        // Prepare the Block Data
        const certificateData = {
            studentName: req.body.studentName,
            course: req.body.course,
            issueDate: req.body.issueDate,
            signature: hexHash
        };

        // Create a New Block
        const newBlockIndex = blockCertifyChain.chain.length;
        const newBlock = new Block(
            newBlockIndex, 
            new Date().toISOString(), 
            certificateData
        );

        // Add to Blockchain (Memory)
        blockCertifyChain.addBlock(newBlock);

        // Save to MongoDB (Permanent)
        const blockToSave = new BlockModel({
            index: newBlock.index,
            timestamp: newBlock.timestamp,
            data: newBlock.data,
            previousHash: newBlock.previousHash,
            hash: newBlock.hash
        });
        await blockToSave.save();

        // Cleanup the file
        if (req.file && fs.existsSync(req.file.path)) {
            fs.unlinkSync(req.file.path);
        }

        // Render Success Page
        res.render("issue-success", { block: newBlock, certificate: certificateData });

    } catch (err) {
        console.error("Error issuing certificate:", err);
        res.status(500).send("Server Error occurred while mining the block.");
    }
});


