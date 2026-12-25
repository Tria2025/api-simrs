import { createCrudService } from './crudService';

export const dokterApi = createCrudService('dokter');
export const pasienApi = createCrudService('pasien');
export const jadwalPraktikApi = createCrudService('jadwal_praktik');
export const pendaftaranApi = createCrudService('pendaftaran', { updateVia: 'json' });
export const rekamMedisApi = createCrudService('rekam_medis');
export const resepApi = createCrudService('resep_obat');
export const usersApi = createCrudService('users');
