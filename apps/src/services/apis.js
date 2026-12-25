import { BASE_URL } from '../config/api';
import { createCrudService, request } from './crudService';

export const dokterApi = createCrudService('dokter');
const pasienCrudService = createCrudService('pasien');
export const pasienApi = {
  ...pasienCrudService,
  availableUsers: async (pasienId) => {
    const query = pasienId ? `?pasien_id=${encodeURIComponent(pasienId)}` : '';
    const data = (await request(`${BASE_URL}/pasien/user-options.php${query}`)).data;
    return Array.isArray(data) ? data : [];
  },
};
export const jadwalPraktikApi = createCrudService('jadwal_praktik');
export const pendaftaranApi = createCrudService('pendaftaran', { updateVia: 'json' });
export const rekamMedisApi = createCrudService('rekam_medis');
export const resepApi = createCrudService('resep_obat');
export const usersApi = createCrudService('users', { updateVia: 'json' });
