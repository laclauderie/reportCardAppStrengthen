// src/app/config/cloudinary.config.ts

// ============================================
// CLOUDINARY CONFIGURATION
// Configure upload presets and settings
// ============================================

export interface CloudinaryConfig {
  cloudName: string;
  
  uploadPresets: {
    userPhotos: string;
    establishmentLogos: string;
    studentPhotos?: string;
    teacherPhotos?: string;
    reportCardAssets?: string;
  };
  apiKey?: string; // Optional: For admin operations
  apiSecret?: string; // Optional: For admin operations (never expose in frontend)
}

// ============================================
// MAIN CONFIGURATION
// ============================================

export const cloudinaryConfig: CloudinaryConfig = {
  // Your Cloudinary cloud name
  cloudName: 'dha5bxbhr', // TODO: Replace with your actual cloud name
  
  // Upload presets (must be created in Cloudinary dashboard)
  uploadPresets: {
    // User profile photos
    // Preset settings in Cloudinary:
    // - Mode: Unsigned
    // - Folder: users/
    // - Transformations: 
    //   - w_500, h_500, c_fill, g_face, q_auto, f_auto
    //   - w_150, h_150, c_fill, g_face (thumbnail)
    userPhotos: 'user_photos_preset', // TODO: Replace with your preset name
    
    // Establishment/School logos
    // Preset settings in Cloudinary:
    // - Mode: Unsigned
    // - Folder: establishments/
    // - Transformations:
    //   - w_800, h_400, c_fit, q_auto, f_auto
    //   - w_200, h_100, c_fit (thumbnail)
    establishmentLogos: 'establishment_logos_preset', // TODO: Replace with your preset name
    
    // Student photos (optional - can reuse userPhotos)
    // Preset settings in Cloudinary:
    // - Mode: Unsigned
    // - Folder: students/
    // - Transformations:
    //   - w_400, h_400, c_fill, g_face, q_auto, f_auto
    studentPhotos: 'student_photos_preset', // TODO: Replace with your preset name
    
    // Teacher photos (optional - can reuse userPhotos)
    teacherPhotos: 'teacher_photos_preset', // TODO: Replace with your preset name
    
    // Report card assets (templates, backgrounds, logos)
    // Preset settings in Cloudinary:
    // - Mode: Unsigned
    // - Folder: report-cards/
    // - Transformations:
    //   - w_2480, h_3508, c_fit, q_90, f_auto (A4 size at 300dpi)
    reportCardAssets: 'report_card_assets_preset' // TODO: Replace with your preset name
  },
  
  // Optional: API Key (only if you need signed uploads or admin operations)
  // Note: Never expose apiSecret in frontend code
  // apiKey: 'your-api-key'
};

// ============================================
// PRESET CONFIGURATION GUIDE
// ============================================

/**
 * HOW TO CREATE UPLOAD PRESETS IN CLOUDINARY:
 * 
 * 1. Go to Cloudinary Dashboard > Settings > Upload
 * 2. Scroll to "Upload presets" section
 * 3. Click "Add upload preset"
 * 
 * FOR USER PHOTOS PRESET:
 * - Preset name: user_photos_preset
 * - Signing mode: Unsigned
 * - Folder: users/
 * - Allowed formats: jpg, jpeg, png, gif, webp
 * - Max file size: 10 MB
 * - Eager transformations:
 *   - w_500,h_500,c_fill,g_face,q_auto,f_auto
 *   - w_150,h_150,c_fill,g_face,q_auto,f_auto
 * - Auto tagging: user, profile
 * 
 * FOR ESTABLISHMENT LOGOS PRESET:
 * - Preset name: establishment_logos_preset
 * - Signing mode: Unsigned
 * - Folder: establishments/
 * - Allowed formats: jpg, jpeg, png, webp
 * - Max file size: 5 MB
 * - Eager transformations:
 *   - w_800,h_400,c_fit,q_auto,f_auto
 *   - w_200,h_100,c_fit,q_auto,f_auto
 * - Auto tagging: establishment, logo
 * 
 * FOR STUDENT PHOTOS PRESET:
 * - Preset name: student_photos_preset
 * - Signing mode: Unsigned
 * - Folder: students/
 * - Allowed formats: jpg, jpeg, png, webp
 * - Max file size: 10 MB
 * - Eager transformations:
 *   - w_400,h_400,c_fill,g_face,q_auto,f_auto
 *   - w_200,h_200,c_fill,g_face,q_auto,f_auto
 * - Auto tagging: student, photo
 * 
 * FOR REPORT CARD ASSETS PRESET:
 * - Preset name: report_card_assets_preset
 * - Signing mode: Unsigned
 * - Folder: report-cards/
 * - Allowed formats: jpg, jpeg, png, pdf
 * - Max file size: 20 MB
 * - Eager transformations:
 *   - w_2480,h_3508,c_fit,q_90,f_auto (A4 @ 300dpi)
 *   - w_595,h_842,c_fit,q_80,f_auto (A4 @ 72dpi preview)
 * - Auto tagging: report-card, template
 */

// ============================================
// VALIDATION RULES
// ============================================

export const cloudinaryValidationRules = {
  userPhotos: {
    maxSize: 10 * 1024 * 1024, // 10 MB
    minWidth: 150,
    minHeight: 150,
    maxWidth: 5000,
    maxHeight: 5000,
    allowedTypes: ['image/jpeg', 'image/jpg', 'image/png', 'image/webp'],
    aspectRatio: { min: 0.8, max: 1.2 } // Near square
  },
  
  establishmentLogos: {
    maxSize: 5 * 1024 * 1024, // 5 MB
    minWidth: 200,
    minHeight: 100,
    maxWidth: 4000,
    maxHeight: 2000,
    allowedTypes: ['image/jpeg', 'image/jpg', 'image/png', 'image/webp'],
    aspectRatio: { min: 1.5, max: 4.0 } // Wide format
  },
  
  studentPhotos: {
    maxSize: 10 * 1024 * 1024, // 10 MB
    minWidth: 200,
    minHeight: 200,
    maxWidth: 4000,
    maxHeight: 4000,
    allowedTypes: ['image/jpeg', 'image/jpg', 'image/png', 'image/webp'],
    aspectRatio: { min: 0.9, max: 1.1 } // Square
  },
  
  reportCardAssets: {
    maxSize: 20 * 1024 * 1024, // 20 MB
    minWidth: 595,
    minHeight: 842,
    maxWidth: 2480,
    maxHeight: 3508,
    allowedTypes: ['image/jpeg', 'image/jpg', 'image/png', 'application/pdf'],
    aspectRatio: { min: 0.6, max: 0.8 } // A4 format (1:1.414)
  }
};

// ============================================
// TRANSFORMATION TEMPLATES
// ============================================

export const cloudinaryTransformations = {
  avatar: {
    tiny: 'w_50,h_50,c_fill,g_face,q_auto,f_auto',
    small: 'w_100,h_100,c_fill,g_face,q_auto,f_auto',
    medium: 'w_150,h_150,c_fill,g_face,q_auto,f_auto',
    large: 'w_300,h_300,c_fill,g_face,q_auto,f_auto'
  },
  
  logo: {
    thumbnail: 'w_100,h_50,c_fit,q_auto,f_auto',
    small: 'w_200,h_100,c_fit,q_auto,f_auto',
    medium: 'w_400,h_200,c_fit,q_auto,f_auto',
    large: 'w_800,h_400,c_fit,q_auto,f_auto'
  },
  
  studentPhoto: {
    thumbnail: 'w_100,h_100,c_fill,g_face,q_auto,f_auto',
    card: 'w_200,h_200,c_fill,g_face,q_auto,f_auto',
    profile: 'w_400,h_400,c_fill,g_face,q_auto,f_auto'
  },
  
  reportCard: {
    preview: 'w_595,h_842,c_fit,q_80,f_auto', // A4 preview
    print: 'w_2480,h_3508,c_fit,q_90,f_auto', // A4 print quality
    thumbnail: 'w_200,h_283,c_fit,q_auto,f_auto' // A4 thumbnail
  }
};

// ============================================
// FOLDER STRUCTURE
// ============================================

export const cloudinaryFolders = {
  users: (userId: string) => `users/${userId}`,
  establishments: (establishmentId: string) => `establishments/${establishmentId}`,
  students: (establishmentId: string, studentId: string) => 
    `establishments/${establishmentId}/students/${studentId}`,
  teachers: (establishmentId: string, teacherId: string) => 
    `establishments/${establishmentId}/teachers/${teacherId}`,
  reportCards: (establishmentId: string, type: 'templates' | 'backgrounds' | 'logos' | 'generated') => 
    `establishments/${establishmentId}/report-cards/${type}`,
  reports: (establishmentId: string, studentId: string, academicPeriodId: string) =>
    `establishments/${establishmentId}/reports/${academicPeriodId}/${studentId}`
};

// ============================================
// HELPER FUNCTIONS
// ============================================

/**
 * Get the appropriate preset for a given upload type
 */
export function getPresetForType(type: 'user' | 'student' | 'teacher' | 'establishment' | 'report-card'): string {
  switch (type) {
    case 'user':
      return cloudinaryConfig.uploadPresets.userPhotos;
    case 'student':
      return cloudinaryConfig.uploadPresets.studentPhotos || cloudinaryConfig.uploadPresets.userPhotos;
    case 'teacher':
      return cloudinaryConfig.uploadPresets.teacherPhotos || cloudinaryConfig.uploadPresets.userPhotos;
    case 'establishment':
      return cloudinaryConfig.uploadPresets.establishmentLogos;
    case 'report-card':
      return cloudinaryConfig.uploadPresets.reportCardAssets || cloudinaryConfig.uploadPresets.establishmentLogos;
    default:
      return cloudinaryConfig.uploadPresets.userPhotos;
  }
}

/**
 * Get validation rules for a given upload type
 */
export function getValidationRules(type: keyof typeof cloudinaryValidationRules) {
  return cloudinaryValidationRules[type];
}

/**
 * Get transformation string for a given size and type
 */
export function getTransformation(
  category: keyof typeof cloudinaryTransformations, 
  size: string
): string {
  const transforms = cloudinaryTransformations[category];
  return transforms[size as keyof typeof transforms] || '';
}

// ============================================
// EXPORTS
// ============================================

export default cloudinaryConfig;