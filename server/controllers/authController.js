import bcrypt from 'bcryptjs'
import Board from '../models/Board.js'
import User, { deriveInitials } from '../models/User.js'
import { ROLE_MATRIX, signToken } from '../middleware/auth.js'
import { DEMO_USERS_SPEC, ensureSeedData } from '../services/seedService.js'

const AVATAR_PALETTE = ['#2563EB', '#0D9488', '#7C3AED', '#D97706', '#E11D48', '#0284C7']

function pickAvatarColor(email = '') {
  let hash = 0
  for (let i = 0; i < email.length; i += 1) {
    hash = (hash * 31 + email.charCodeAt(i)) % AVATAR_PALETTE.length
  }
  return AVATAR_PALETTE[Math.abs(hash)]
}

async function provisionStarterBoardIfNeeded(user) {
  const email = user.email.toLowerCase()

  // Attach userId to any boards where this email was already invited
  await Board.updateMany(
    { 'members.email': email },
    {
      $set: {
        'members.$.userId': user._id,
        'members.$.name': user.name,
        'members.$.initials': user.initials,
        'members.$.avatarColor': user.avatarColor,
      },
    },
  )

  const memberCount = await Board.countDocuments({
    $or: [{ 'members.userId': user._id }, { 'members.email': email }],
  })
  if (memberCount > 0) return

  await Board.create({
    title: `${user.name.split(' ')[0]}'s Sprint Board`,
    description: 'Personal workspace board created on sign-up.',
    sprintGoal: 'Organize active sprint deliverables and surface blockers early.',
    prefix: 'SP',
    nextCardNumber: 102,
    members: [
      {
        userId: user._id,
        name: user.name,
        email: user.email,
        initials: user.initials,
        avatarColor: user.avatarColor,
        role: 'owner',
      },
    ],
    lists: [
      { id: `list-backlog-${Date.now()}`, title: 'Backlog', stage: 'backlog', wipLimit: null, cards: [] },
      {
        id: `list-active-${Date.now()}`,
        title: 'In Progress',
        stage: 'active',
        wipLimit: 3,
        cards: [
          {
            id: `card-welcome-${Date.now()}`,
            key: 'SP-101',
            title: 'Define sprint priorities & invite teammates',
            description: 'Use Team & Access in the header to invite Members or Viewers, then run Board Pulse.',
            priority: 'medium',
            labels: ['Planning'],
            assigneeEmail: user.email,
            assigneeName: user.name,
            assigneeInitials: user.initials,
            assigneeColor: user.avatarColor,
            status: 'on_track',
            createdBy: user.name,
          },
        ],
      },
      { id: `list-review-${Date.now()}`, title: 'In Review', stage: 'review', wipLimit: 2, cards: [] },
      { id: `list-done-${Date.now()}`, title: 'Done', stage: 'done', wipLimit: null, cards: [] },
    ],
  })
}

export async function register(req, res) {
  const name = req.body.name?.trim()
  const email = req.body.email?.trim().toLowerCase()
  const password = req.body.password || ''

  if (!name || name.length < 2) {
    return res.status(400).json({ message: 'Please enter your full name (at least 2 characters).' })
  }
  if (!email || !email.includes('@')) {
    return res.status(400).json({ message: 'Please enter a valid email address.' })
  }
  if (password.length < 6) {
    return res.status(400).json({ message: 'Password must be at least 6 characters.' })
  }

  const existing = await User.findOne({ email })
  if (existing) {
    return res.status(409).json({ message: 'An account with this email already exists.' })
  }

  const passwordHash = await bcrypt.hash(password, 10)
  const user = await User.create({
    name,
    email,
    passwordHash,
    authProvider: 'local',
    initials: deriveInitials(name),
    avatarColor: pickAvatarColor(email),
  })

  await provisionStarterBoardIfNeeded(user)

  const token = signToken(user)
  res.status(201).json({
    token,
    user: user.toJSON(),
    roleMatrix: ROLE_MATRIX,
  })
}

export async function login(req, res) {
  const email = req.body.email?.trim().toLowerCase()
  const password = req.body.password || ''

  if (!email || !password) {
    return res.status(400).json({ message: 'Email and password are required.' })
  }

  const user = await User.findOne({ email })
  if (!user) {
    return res.status(401).json({ message: 'Invalid email or password.' })
  }
  if (!user.passwordHash) {
    return res.status(401).json({ message: 'This account uses Google Sign-In. Please continue with Google.' })
  }

  const matches = await bcrypt.compare(password, user.passwordHash)
  if (!matches) {
    return res.status(401).json({ message: 'Invalid email or password.' })
  }

  const token = signToken(user)
  res.json({
    token,
    user: user.toJSON(),
    roleMatrix: ROLE_MATRIX,
  })
}

export async function googleLogin(req, res) {
  const credential = req.body.credential?.trim()
  const expectedClientId = process.env.GOOGLE_CLIENT_ID?.trim()

  if (!expectedClientId) {
    return res.status(503).json({
      code: 'GOOGLE_AUTH_UNCONFIGURED',
      message: 'Google Sign-In is not configured on the server yet (set GOOGLE_CLIENT_ID).',
    })
  }
  if (!credential) {
    return res.status(400).json({ message: 'Google ID token credential is required.' })
  }

  const verifyUrl = `https://oauth2.googleapis.com/tokeninfo?id_token=${encodeURIComponent(credential)}`
  const response = await fetch(verifyUrl)
  if (!response.ok) {
    return res.status(401).json({ message: 'Google token verification failed. Please try again.' })
  }

  const payload = await response.json()
  if (payload.aud !== expectedClientId) {
    return res.status(401).json({ message: 'Google token audience mismatch.' })
  }
  if (payload.email_verified !== 'true' && payload.email_verified !== true) {
    return res.status(401).json({ message: 'Google account email must be verified.' })
  }

  const email = (payload.email || '').toLowerCase().trim()
  const name = (payload.name || email.split('@')[0]).trim()
  const googleId = payload.sub

  let user = await User.findOne({ $or: [{ googleId }, { email }] })
  if (!user) {
    user = await User.create({
      name,
      email,
      passwordHash: '',
      authProvider: 'google',
      googleId,
      initials: deriveInitials(name),
      avatarColor: pickAvatarColor(email),
    })
  } else if (!user.googleId) {
    user.googleId = googleId
    await user.save()
  }

  await provisionStarterBoardIfNeeded(user)

  const token = signToken(user)
  res.json({
    token,
    user: user.toJSON(),
    roleMatrix: ROLE_MATRIX,
  })
}

export async function demoLogin(req, res) {
  const requestedRole = (req.body.role || 'owner').toLowerCase()
  if (!['owner', 'member', 'viewer'].includes(requestedRole)) {
    return res.status(400).json({ message: 'Role must be owner, member, or viewer.' })
  }

  await ensureSeedData()
  const spec = DEMO_USERS_SPEC.find((item) => item.demoRole === requestedRole)
  const user = await User.findOne({ email: spec.email })

  if (!user) {
    return res.status(500).json({ message: 'Demo persona unavailable.' })
  }

  const token = signToken(user)
  res.json({
    token,
    user: user.toJSON(),
    roleMatrix: ROLE_MATRIX,
  })
}

export async function getMe(req, res) {
  res.json({
    user: req.user.toJSON(),
    roleMatrix: ROLE_MATRIX,
  })
}

export async function getDemoPersonas(_req, res) {
  res.json({
    personas: DEMO_USERS_SPEC.filter((u) => u.demoRole).map((u) => ({
      name: u.name,
      email: u.email,
      initials: u.initials,
      avatarColor: u.avatarColor,
      role: u.demoRole,
    })),
    roleMatrix: ROLE_MATRIX,
  })
}
