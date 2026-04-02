export const environment = {
  production: true,

  supabase: {
    url: 'https://ilcozullkrsfjtjrbnsz.supabase.co',
    anonKey: 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6ImlsY296dWxsa3JzZmp0anJibnN6Iiwicm9sZSI6ImFub24iLCJpYXQiOjE3NTkxMzc1MjksImV4cCI6MjA3NDcxMzUyOX0.vI07Ju7CEtOOyT2sZbD5XM9wedtogGQLnOZWjuJB57Y'
  },

  cloudinary: {
    cloudName: 'dha5bxbhr',
    uploadPresets: {
      userPhotos: 'user_photos',
      establishmentLogos: 'establishment_logos'
    }
  }
};
