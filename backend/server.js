const express = require('express');
const morgan = require('morgan');
const mongoose = require('mongoose');
require('dotenv').config();


const vendorsRouter = require('./routes/vendors');
const rfpsRouter = require('./routes/rfps');
const inboundRouter = require('./routes/inbound');


const app = express();
app.use(express.json({ limit: '2mb' }));
app.use(express.urlencoded({ extended: true }));
app.use(morgan('dev'));


// Connect DB
mongoose.connect(process.env.MONGO_URI, { useNewUrlParser: true, useUnifiedTopology: true })
.then(()=> console.log('Mongo connected'))
.catch(err=> { console.error(err); process.exit(1); });


app.use('/api/vendors', vendorsRouter);
app.use('/api/rfps', rfpsRouter);
app.use('/api/inbound', inboundRouter);


app.get('/', (req,res)=> res.json({ok:true, msg:'AI RFP backend running'}));


const port = process.env.PORT || 4000;
app.listen(port, ()=> console.log(`Server listening on ${port}`));