import 'dotenv/config';import mongoose from 'mongoose';import {createApp} from './app.js';
if(!process.env.JWT_SECRET || process.env.JWT_SECRET==='replace-with-a-long-random-secret'){console.error('Set a strong JWT_SECRET in server/.env');process.exit(1);}
try{await mongoose.connect(process.env.MONGODB_URI||'mongodb://127.0.0.1:27017/interviewai');console.log('MongoDB connected');createApp().listen(process.env.PORT||5000,()=>console.log(`API listening on port ${process.env.PORT||5000}`));}catch(error){console.error('Could not connect to MongoDB:',error.message);process.exit(1);}
