import mongoose from 'mongoose'

const cardSchema = new mongoose.Schema({
  title: { type: String, required: true, trim: true, maxlength: 200 },
  description: { type: String, trim: true, maxlength: 2000, default: '' },
  labels: [{ type: String, trim: true }],
  due: { type: String, trim: true, default: '' },
  assignee: { type: String, trim: true, default: '' },
}, { timestamps: true })

const listSchema = new mongoose.Schema({
  title: { type: String, required: true, trim: true, maxlength: 100 },
  cards: [cardSchema],
})

const boardSchema = new mongoose.Schema({
  title: { type: String, required: true, trim: true, maxlength: 100 },
  lists: [listSchema],
}, { timestamps: true })

export default mongoose.model('Board', boardSchema)