import makeListScreen from '../components/makeListScreen';
import makeFormScreen from '../components/makeFormScreen';
import {
  dokterApi, pasienApi, jadwalPraktikApi, pendaftaranApi, rekamMedisApi, resepApi, usersApi,
} from '../services/apis';
import {
  maxLength, minLength, NO_SIP_RE, notFutureDate, pattern, validDate,
} from '../utils/validators';
import { notify } from '../utils/dialog';

// ---------- Helper validasi ----------
const positiveInteger = (label) =>
  pattern(/^[1-9]\d*$/, `${label} harus bilangan bulat lebih dari 0`);

const exactDigits = (label, n) =>
  pattern(new RegExp(`^\\d{${n}}$`), `${label} harus ${n} digit angka`);

// ---------- Pemuat pilihan untuk field select ----------
const pasienOptions = async () =>
  (await pasienApi.list()).map((p) => ({ value: p.id, label: `${p.no_rm} - ${p.nama}` }));

const pasienUserOptions = async (_currentUserId, { item } = {}) =>
  (await pasienApi.availableUsers(item?.id)).map((user) => ({
    value: user.id,
    label: `ID ${user.id} - ${user.nama} - ${user.email}`,
  }));

const dokterOptions = async () =>
  (await dokterApi.list()).map((d) => ({ value: d.id, label: `${d.nama} (${d.spesialisasi || '-'})` }));

const jadwalPraktikOptions = async () =>
  (await jadwalPraktikApi.list()).map((jadwal) => ({
    value: jadwal.id,
    label: `${jadwal.nama_dokter || `Dokter #${jadwal.dokter_id}`} - ${jadwal.nama_poli || `Poli #${jadwal.poli_id}`}`,
    description: `${jadwal.hari} ${String(jadwal.jam_mulai || '').slice(0, 5)}-${String(jadwal.jam_selesai || '').slice(0, 5)}${jadwal.kuota != null ? ` | Kuota: ${jadwal.kuota}` : ''}`,
  }));

const pendaftaranOptions = async (currentPendaftaranId) => {
  const [pendaftaran, rekamMedis] = await Promise.all([
    pendaftaranApi.list(),
    rekamMedisApi.list(),
  ]);
  const usedPendaftaranIds = new Set(
    rekamMedis
      .filter((record) => String(record.pendaftaran_id) !== String(currentPendaftaranId))
      .map((record) => String(record.pendaftaran_id))
  );

  return pendaftaran
    .filter((item) => !usedPendaftaranIds.has(String(item.id)))
    .map((item) => ({
      value: item.id,
      label: `#${item.id} antrian ${item.no_antrian} (${item.tanggal_kunjungan})`,
    }));
};

const rekamMedisOptions = async () => {
  const [records, registrations, patients] = await Promise.all([
    rekamMedisApi.list(),
    pendaftaranApi.list(),
    pasienApi.list(),
  ]);
  const registrationById = new Map(registrations.map((record) => [String(record.id), record]));
  const patientById = new Map(patients.map((patient) => [String(patient.id), patient]));

  return records.map((record) => {
    const registration = registrationById.get(String(record.pendaftaran_id));
    const patient = registration && patientById.get(String(registration.pasien_id));
    const patientLabel = patient
      ? `${patient.nama} (RM ${patient.no_rm})`
      : `Kunjungan #${record.pendaftaran_id}`;

    return {
      value: record.id,
      label: `Rekam Medis #${record.id} - ${patientLabel}${
        registration?.tanggal_kunjungan ? ` - ${registration.tanggal_kunjungan}` : ''
      }`,
    };
  });
};

// ---------- DOKTER ----------
export const DokterList = makeListScreen({
  api: dokterApi, formRoute: 'DokterForm',
  titleOf: (d) => d.nama,
  subOf: (d) => `${d.spesialisasi || '-'} | SIP: ${d.no_sip || '-'}`,
});

export const DokterForm = makeFormScreen({
  api: dokterApi,
  fields: [
    { name: 'nama', label: 'Nama Dokter', required: true, maxLength: 100 },
    { name: 'spesialisasi', label: 'Spesialisasi', required: true, maxLength: 100 },
    {
      name: 'no_sip', label: 'No. SIP', required: true, maxLength: 50,
      validate: [
        pattern(NO_SIP_RE, 'No. SIP hanya boleh berisi huruf, angka, titik, garis miring, atau tanda hubung'),
      ],
    },
  ],
});

// ---------- PASIEN ----------
export const PasienList = makeListScreen({
  api: pasienApi, formRoute: 'PasienForm',
  titleOf: (p) => p.nama,
  subOf: (p) => `RM ${p.no_rm} | NIK ${p.nik} | ${p.jenis_kelamin} | ${p.tgl_lahir}`,
});

export const PasienForm = makeFormScreen({
  api: pasienApi,
  fields: [
    {
      name: 'user_id', label: 'Akun User Pasien', type: 'select',
      required: true, validate: [positiveInteger('ID User')],
      emptyOptionsMessage: 'Belum ada akun ber-role pasien yang belum terhubung ke data pasien.',
      loadOptions: pasienUserOptions,
    },
    {
      name: 'nik', label: 'NIK', type: 'number',
      required: true, maxLength: 16, validate: [exactDigits('NIK', 16)],
    },
    { name: 'no_rm', label: 'No. Rekam Medis', required: true, maxLength: 20 },
    { name: 'nama', label: 'Nama Lengkap', required: true, maxLength: 100 },
    {
      name: 'tgl_lahir', label: 'Tanggal Lahir', type: 'date',
      required: true, datePicker: true, maximumDate: 'today',
      validate: [validDate('Tanggal lahir'), notFutureDate('Tanggal lahir')],
    },
    {
      name: 'jenis_kelamin', label: 'Jenis Kelamin', type: 'select', required: true,
      options: [
        { value: 'L', label: 'Laki-laki' },
        { value: 'P', label: 'Perempuan' },
      ],
    },
    { name: 'alamat', label: 'Alamat', type: 'multiline' },
  ],
});

// ---------- PENDAFTARAN ----------
const STATUS_COLOR = {
  dipanggil: '#2563eb',
  selesai: '#16a34a',
  batal: '#6b7280',
};

export const PendaftaranList = makeListScreen({
  api: pendaftaranApi, formRoute: 'PendaftaranForm',
  titleOf: (p) => `Antrian ${p.no_antrian} - ${p.tanggal_kunjungan}`,
  subOf: (p) => `Pasien #${p.pasien_id} | Jadwal #${p.jadwal_praktik_id ?? p.jadwal_id} | Status: ${p.status}`,
  // Tombol ubah status (alur: menunggu -> dipanggil -> selesai / batal)
  actions: (item, { reload }) =>
    ['dipanggil', 'selesai', 'batal']
      .filter((st) => st !== item.status)
      .map((st) => ({
        label: st, color: STATUS_COLOR[st],
        onPress: async () => {
          try {
            await pendaftaranApi.update(item.id, {
              pasien_id: item.pasien_id,
              jadwal_praktik_id: item.jadwal_praktik_id ?? item.jadwal_id,
              tanggal_kunjungan: item.tanggal_kunjungan,
              no_antrian: item.no_antrian,
              status: st,
            });
            reload();
          } catch (e) {
            notify('Gagal ubah status', e.message);
          }
        },
      })),
});

export const PendaftaranForm = makeFormScreen({
  api: pendaftaranApi,
  fields: [
    {
      name: 'pasien_id', label: 'Pasien', type: 'select',
      required: true, loadOptions: pasienOptions,
    },
    {
      name: 'jadwal_praktik_id', label: 'Jadwal Praktik', type: 'select', dropdown: true,
      required: true, validate: [positiveInteger('Jadwal Praktik')],
      loadOptions: jadwalPraktikOptions,
    },
    {
      name: 'tanggal_kunjungan', label: 'Tanggal Kunjungan', type: 'date',
      required: true, datePicker: true, validate: [validDate('Tanggal kunjungan')],
    },
    {
      name: 'no_antrian', label: 'No. Antrian', type: 'number',
      required: true, validate: [positiveInteger('No. antrian')],
    },
    {
      name: 'status', label: 'Status', type: 'select', required: true,
      default: 'menunggu',
      options: ['menunggu', 'dipanggil', 'selesai', 'batal']
        .map((v) => ({ value: v, label: v })),
    },
  ],
});

// ---------- REKAM MEDIS ----------
export const RekamMedisList = makeListScreen({
  api: rekamMedisApi, formRoute: 'RekamMedisForm',
  titleOf: (r) => `Rekam Medis #${r.id} (Pendaftaran #${r.pendaftaran_id})`,
  subOf: (r) => `Dokter #${r.dokter_id} | Diagnosa: ${r.diagnosa}`,
  actions: (item, { navigation }) => [{
    label: 'Resep', color: '#7c3aed',
    onPress: () => navigation.navigate('ResepList', { rekam_medis_id: item.id }),
  }],
});

export const RekamMedisForm = makeFormScreen({
  api: rekamMedisApi,
  fields: [
    {
      name: 'pendaftaran_id', label: 'Pendaftaran', type: 'select',
      required: true, loadOptions: pendaftaranOptions,
    },
    {
      name: 'dokter_id', label: 'Dokter Pemeriksa', type: 'select',
      required: true, loadOptions: dokterOptions,
    },
    { name: 'diagnosa', label: 'Diagnosa', type: 'multiline', required: true },
    { name: 'catatan', label: 'Catatan', type: 'multiline' },
  ],
});

// ---------- RESEP OBAT (data anak dari rekam medis) ----------
export const ResepList = makeListScreen({
  api: resepApi, formRoute: 'ResepForm', filterBy: 'rekam_medis_id',
  titleOf: (r) => `${r.nama_obat} x${r.jumlah}`,
  subOf: (r) => `Dosis: ${r.dosis || '-'}`,
});

export const ResepForm = makeFormScreen({
  api: resepApi,
  fields: [
    {
      name: 'rekam_medis_id', label: 'Rekam Medis / Kunjungan',
      type: 'select', dropdown: true, required: true,
      validate: [positiveInteger('Rekam medis')],
      placeholder: 'Pilih rekam medis / kunjungan',
      emptyOptionsMessage: 'Belum ada rekam medis untuk dikaitkan.',
      loadOptions: rekamMedisOptions,
    },
    {
      name: 'nama_obat', label: 'Nama Obat', required: true, maxLength: 150,
      validate: [minLength(2, 'Nama obat minimal 2 karakter')],
    },
    {
      name: 'dosis', label: 'Dosis (mis. 3 x 1 sehari)', required: true, maxLength: 100,
      validate: [
        minLength(3, 'Dosis minimal 3 karakter'),
        maxLength(100, 'Dosis maksimal 100 karakter'),
      ],
    },
    {
      name: 'jumlah', label: 'Jumlah', type: 'number',
      required: true, default: '1',
      validate: [pattern(/^[1-9]\d{0,2}$/, 'Jumlah harus bilangan bulat antara 1 dan 999')],
    },
  ],
});

// ---------- Users ----------
const USER_ROLE_BADGES = {
  pasien: { label: 'Pasien', color: '#1d4ed8', backgroundColor: '#dbeafe' },
  dokter: { label: 'Dokter', color: '#15803d', backgroundColor: '#dcfce7' },
  admin: { label: 'Admin', color: '#7e22ce', backgroundColor: '#f3e8ff' },
};

export const UsersList = makeListScreen({
  api: usersApi, formRoute: 'UsersForm',
  titleOf: (p) => p.nama,
  subOf: (p) => `${p.email}`,
  badgeOf: (user) =>
    USER_ROLE_BADGES[String(user.role || '').trim().toLowerCase()] || {
      label: '-', color: '#4b5563', backgroundColor: '#e5e7eb',
    },
});

export const UsersForm = makeFormScreen({
  api: usersApi,
  fields: [
    { name: 'nama', label: 'Nama Lengkap', required: true, maxLength: 100 },
    { name: 'email', label: 'E-mail', type: 'email', required: true },
    {
      name: 'password',
      label: 'Password',
      editLabel: 'Password (kosongkan jika tidak diubah)',
      type: 'password',
      requiredOnCreate: true,
      validate: [minLength(6, 'Password minimal 6 karakter')],
    },
    {
      name: 'role', label: 'Role', type: 'select', default: 'pasien',
      options: [
        { value: 'pasien', label: 'Pasien' },
        { value: 'dokter', label: 'Dokter' },
        { value: 'admin', label: 'Admin' },
      ],
    },
  ],
});
