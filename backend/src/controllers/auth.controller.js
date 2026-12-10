const { z } = require('zod');

const signupSchema = z.object({
  name: z.string().trim().min(2, 'Name must be at least 2 characters').max(80),
  email: z.string().trim().email('Please enter a valid email address'),
  password: z.string().min(6, 'Password must be at least 6 characters').max(128),
});

const loginSchema = z.object({
  email: z.string().trim().email('Please enter a valid email address'),
  password: z.string().min(1, 'Password is required'),
});

const preferencesSchema = z.object({
  name: z.string().trim().min(2).max(80).optional(),
  notificationsEnabled: z.boolean().optional(),
});

function createAuthController(authService) {
  return {
    signup: async (req, res, next) => {
      try {
        const body = signupSchema.parse(req.body);
        const result = await authService.signup(body);
        res.status(201).json({ data: result });
      } catch (err) {
        next(err);
      }
    },

    login: async (req, res, next) => {
      try {
        const body = loginSchema.parse(req.body);
        const result = await authService.login(body);
        res.status(200).json({ data: result });
      } catch (err) {
        next(err);
      }
    },

    logout: async (req, res, next) => {
      try {
        await authService.logout(req.authToken);
        res.status(200).json({ data: { loggedOut: true } });
      } catch (err) {
        next(err);
      }
    },

    me: async (req, res) => {
      res.status(200).json({ data: { user: req.user } });
    },

    updatePreferences: async (req, res, next) => {
      try {
        const body = preferencesSchema.parse(req.body);
        const user = await authService.updatePreferences(req.user.id, body);
        res.status(200).json({ data: { user } });
      } catch (err) {
        next(err);
      }
    },
  };
}

module.exports = {
  createAuthController,
};
