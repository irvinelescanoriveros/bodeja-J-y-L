
// comun/js/supabase.js
// Conexion con Supabase. Es el UNICO archivo donde se escriben los datos
// de conexion.
//
// IMPORTANTE:
//  - Aqui solo va la clave PUBLICABLE (empieza con sb_publishable_).
//  - NUNCA pongas la "secret key" ni la contrasena de la base de datos.
import { createClient } from 'https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2/+esm';

const SUPABASE_URL = 'https://pnnzngkzbevshoonyzds.supabase.co';
const SUPABASE_CLAVE_PUBLICABLE = 'sb_publishable_eqb5Mi0bdC6WfsKpRZZKEA_IZFlPIYE';

export const supabase = createClient(SUPABASE_URL, SUPABASE_CLAVE_PUBLICABLE, {
    auth: {
        persistSession: true,
        autoRefreshToken: true,
        detectSessionInUrl: false
    }
});
