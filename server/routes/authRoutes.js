import { Router } from 'express'
import {
  demoLogin,
  getDemoPersonas,
  getMe,
  googleLogin,
  login,
  register,
} from '../controllers/authController.js'
import { requireAuth } from '../middleware/auth.js'

const router = Router()

router.get('/demo-personas', getDemoPersonas)
router.post('/demo-login', demoLogin)
router.post('/register', register)
router.post('/login', login)
router.post('/google', googleLogin)
router.get('/me', requireAuth, getMe)

export default router
