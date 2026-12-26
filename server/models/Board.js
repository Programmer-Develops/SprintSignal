import mongoose from 'mongoose'

const checklistItemSchema = new mongoose.Schema(
  {
    id: { type: String, required: true },
    text: { type: String, required: true, trim: true, maxlength: 200 },
    done: { type: Boolean, default: false },
  },
  { _id: false },
)

const commentSchema = new mongoose.Schema(
  {
    id: { type: String, required: true },
    authorName: { type: String, required: true, trim: true, maxlength: 80 },
    authorInitials: { type: String, trim: true, maxlength: 3, default: 'TM' },
    authorRole: { type: String, enum: ['owner', 'member', 'viewer'], default: 'member' },
    text: { type: String, required: true, trim: true, maxlength: 1000 },
    createdAt: { type: Date, default: Date.now },
  },
  { _id: false },
)

const cardSchema = new mongoose.Schema(
  {
    id: { type: String, required: true },
    key: { type: String, trim: true, uppercase: true, default: '' },
    title: { type: String, required: true, trim: true, maxlength: 200 },
    description: { type: String, trim: true, maxlength: 3000, default: '' },
    priority: {
      type: String,
      enum: ['urgent', 'high', 'medium', 'low'],
      default: 'medium',
    },
    labels: [{ type: String, trim: true, maxlength: 40 }],
    dueDate: { type: String, trim: true, default: '' },
    assigneeEmail: { type: String, trim: true, lowercase: true, default: '' },
    assigneeName: { type: String, trim: true, default: '' },
    assigneeInitials: { type: String, trim: true, maxlength: 3, default: '' },
    assigneeColor: { type: String, trim: true, default: '#475569' },
    status: {
      type: String,
      enum: ['on_track', 'at_risk', 'blocked'],
      default: 'on_track',
    },
    blockerReason: { type: String, trim: true, maxlength: 500, default: '' },
    blockedByCardIds: [{ type: String, trim: true }],
    checklist: { type: [checklistItemSchema], default: [] },
    comments: { type: [commentSchema], default: [] },
    createdBy: { type: String, trim: true, default: '' },
    createdAt: { type: Date, default: Date.now },
    updatedAt: { type: Date, default: Date.now },
    movedToListAt: { type: Date, default: Date.now },
    completedAt: { type: Date, default: null },
  },
  { _id: false },
)

const listSchema = new mongoose.Schema(
  {
    id: { type: String, required: true },
    title: { type: String, required: true, trim: true, maxlength: 80 },
    stage: {
      type: String,
      enum: ['backlog', 'active', 'review', 'done'],
      default: 'active',
    },
    wipLimit: { type: Number, default: null, min: 1, max: 50 },
    cards: { type: [cardSchema], default: [] },
  },
  { _id: false },
)

const memberSchema = new mongoose.Schema(
  {
    userId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', default: null },
    name: { type: String, required: true, trim: true, maxlength: 80 },
    email: { type: String, required: true, lowercase: true, trim: true },
    initials: { type: String, trim: true, uppercase: true, maxlength: 3 },
    avatarColor: { type: String, default: '#2563EB' },
    role: {
      type: String,
      enum: ['owner', 'member', 'viewer'],
      required: true,
      default: 'member',
    },
    joinedAt: { type: Date, default: Date.now },
  },
  { _id: false },
)

const activitySchema = new mongoose.Schema(
  {
    id: { type: String, required: true },
    actorName: { type: String, required: true },
    actorRole: { type: String, enum: ['owner', 'member', 'viewer'], default: 'member' },
    action: { type: String, required: true, maxlength: 120 },
    target: { type: String, default: '', maxlength: 200 },
    createdAt: { type: Date, default: Date.now },
  },
  { _id: false },
)

const boardSchema = new mongoose.Schema(
  {
    title: { type: String, required: true, trim: true, maxlength: 100 },
    description: { type: String, trim: true, maxlength: 300, default: '' },
    sprintGoal: { type: String, trim: true, maxlength: 240, default: '' },
    prefix: { type: String, trim: true, uppercase: true, maxlength: 5, default: 'SS' },
    nextCardNumber: { type: Number, default: 101 },
    isDemoBoard: { type: Boolean, default: false },
    members: { type: [memberSchema], default: [] },
    lists: { type: [listSchema], default: [] },
    activity: { type: [activitySchema], default: [] },
  },
  {
    timestamps: true,
    toJSON: {
      transform(_doc, ret) {
        ret.id = ret._id.toString()
        delete ret._id
        delete ret.__v
        return ret
      },
    },
  },
)

export default mongoose.model('Board', boardSchema)
