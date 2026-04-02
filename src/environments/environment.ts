
// src/environments/environment.ts
import { cloudinaryConfig } from '../app/config/cloudinary.config'

export const environment = {
  production: false,    

  supabase: {
    url: 'https://cxzocytasuglvrkavcpy.supabase.co',
    anonKey: 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6ImN4em9jeXRhc3VnbHZya2F2Y3B5Iiwicm9sZSI6ImFub24iLCJpYXQiOjE3NjAxOTcwMjIsImV4cCI6MjA3NTc3MzAyMn0.lT9We5hP0K3AjpmQWRZzME-xjdGpOkWR-jLY0mpo34U'
  },

  cloudinary: cloudinaryConfig
};

