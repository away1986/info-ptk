// src/AdminDashboard.jsx
import React, { useState, useEffect } from 'react';
import { supabase } from './supabaseClient';
import { useNavigate } from 'react-router-dom';

const ITEMS_PER_PAGE = 20;

function AdminDashboard() {
  const navigate = useNavigate();
  const [loading, setLoading] = useState(true);
  const [data, setData] = useState([]);
  const [error, setError] = useState(null);

  // --- STATE UNTUK FILTER, PAGINATION, & SEARCH ---
  const [yearList, setYearList] = useState(['Semua Tahun']);
  const [selectedYear, setSelectedYear] = useState('Semua Tahun');
  const [currentPage, setCurrentPage] = useState(1);
  const [totalItems, setTotalItems] = useState(0);
  const [searchQuery, setSearchQuery] = useState('');
  const [debouncedSearch, setDebouncedSearch] = useState('');

  // --- STATE BARU UNTUK KPI ---
  const [kpiSourceData, setKpiSourceData] = useState([]); // Data mentah dari RPC
  const [displayKpis, setDisplayKpis] = useState(null); // Data yang akan ditampilkan di kartu

  // --- EFEK 1: Ambil Daftar Tahun & Data KPI (Jalan sekali) ---
  useEffect(() => {
    async function fetchInitialData() {
      // Panggil RPC yang menghitung total Negeri/Swasta per tahun
      const { data: rpcData, error: rpcError } = await supabase
        .rpc('get_pertumbuhan_jumlah_sekolah');

      if (rpcData) {
        setKpiSourceData(rpcData); // <-- SIMPAN data mentah KPI

        const unikTahun = [...new Set(rpcData.map(item => item.tahun))].sort((a,b) => b-a);
        setYearList(['Semua Tahun', ...unikTahun]);
        // Otomatis set filter ke tahun terbaru
        if (unikTahun.length > 0) {
          setSelectedYear(unikTahun[0].toString());
        }
      } else {
        console.error("Gagal mengambil data KPI/Tahun:", rpcError);
      }
    }
    fetchInitialData();
  }, []); // [] = Jalankan sekali saja

  // --- EFEK 2: Kalkulasi KPI (Jalan saat filter tahun atau data KPI berubah) ---
  useEffect(() => {
    if (kpiSourceData.length === 0) return; // Jangan lakukan apa-apa jika data belum siap

    let tahunTerpilih = selectedYear;

    // Jika 'Semua Tahun' dipilih, kita tampilkan data tahun TERBARU
    if (tahunTerpilih === 'Semua Tahun' && yearList.length > 1) {
      tahunTerpilih = yearList[1]; // yearList[0] adalah 'Semua Tahun'
    }

    // Cari data KPI untuk 'Semua Kecamatan' pada tahun terpilih
    const kpiRow = kpiSourceData.find(d =>
      d.kecamatan === 'Semua Kecamatan' &&
      d.tahun.toString() === tahunTerpilih.toString()
    );

    if (kpiRow) {
      const negeri = kpiRow.total_negeri;
      const swasta = kpiRow.total_swasta;
      const total = negeri + swasta;
      // Hitung rasio % Negeri
      const rasioNegeri = (total === 0) ? 0 : (negeri / total * 100);
      // Hitung rasio % Swasta
      const rasioSwasta = (total === 0) ? 0 : (swasta / total * 100);

      setDisplayKpis({
        tahun: tahunTerpilih,
        negeri: negeri,
        swasta: swasta,
        total: total,
        rasioNegeri: rasioNegeri.toFixed(1), // 1 angka desimal
        rasioSwasta: rasioSwasta.toFixed(1) // Tambahkan rasio swasta
      });
    } else {
      setDisplayKpis(null); // Sembunyikan kartu jika tidak ada data
    }

  }, [selectedYear, kpiSourceData, yearList]); // Awasi perubahan state ini

  // --- EFEK 3: Debouncer untuk Pencarian (Sama) ---
  useEffect(() => {
    const timerId = setTimeout(() => {
      setDebouncedSearch(searchQuery);
      setCurrentPage(1);
    }, 500);

    return () => { clearTimeout(timerId); };
  }, [searchQuery]);

  // --- EFEK 4: Ambil Data Tabel (Sama) ---
  useEffect(() => {
    // Hanya jalankan jika 'kpiSourceData' sudah terisi (artinya initial load selesai)
    if (kpiSourceData.length === 0) {
      setLoading(false); // Selesai loading, tapi jangan fetch data
      return;
    }

    async function fetchData() {
      setLoading(true);
      setError(null);

      const rangeFrom = (currentPage - 1) * ITEMS_PER_PAGE;
      const rangeTo = rangeFrom + ITEMS_PER_PAGE - 1;

      let query = supabase
        .from('data_historis_tahunan')
        .select('*', { count: 'exact' });

      if (selectedYear !== 'Semua Tahun') {
        query = query.eq('tahun', selectedYear);
      }

      if (debouncedSearch) {
        query = query.ilike('nama_sekolah', `%${debouncedSearch}%`);
      }

      query = query
        .order('tahun', { ascending: false })
        .order('nama_sekolah', { ascending: true })
        .range(rangeFrom, rangeTo);

      const { data: fetchedData, error: fetchError, count: totalCount } = await query;

      if (fetchError) {
        setError(fetchError.message);
        console.error('Error fetching data:', fetchError);
      } else {
        setData(fetchedData);
        setTotalItems(totalCount || 0);
      }
      setLoading(false);
    }

    fetchData();
  }, [currentPage, selectedYear, debouncedSearch, kpiSourceData]); // Tambahkan kpiSourceData

  // --- Handler (Fungsi Bantuan - Sama) ---

  const handleLogout = async () => {
    await supabase.auth.signOut();
    navigate('/login');
  };

  const handleDelete = async (id) => {
    if (!window.confirm('Apakah Anda YAKIN ingin menghapus data ini?')) {
      return;
    }
    try {
      const { error: deleteError } = await supabase
        .from('data_historis_tahunan')
        .delete()
        .eq('id', id);

      if (deleteError) throw deleteError;

      setData(data.filter(item => item.id !== id));
      setTotalItems(prevTotal => prevTotal - 1);
      alert('Data berhasil dihapus!');

    } catch (error) {
      alert('Gagal menghapus data: ' + error.message);
      console.error('Error deleting data:', error);
    }
  };

  const handleYearChange = (e) => {
    setSelectedYear(e.target.value);
    setCurrentPage(1);
  };

  const handlePageChange = (newPage) => {
    if (newPage > 0 && newPage <= totalPages) {
      setCurrentPage(newPage);
    }
  };

  const totalPages = Math.ceil(totalItems / ITEMS_PER_PAGE);

  // --- Tampilan (RENDER) ---

  return (
    <div className="dashboard-container">
      <div className="admin-header">
        <h1>Manajemen Data Pendidik</h1>
        <button
          onClick={handleLogout}
          className="admin-logout-button"
        >
          Logout
        </button>
      </div>

      {/* --- KARTU KPI ADMIN (LABEL DIUBAH) --- */}
      {displayKpis && (
        <div className="admin-kpi-container">
          <div className="admin-kpi-card">
            <span className="admin-kpi-label">
              Jumlah Sekolah Negeri
              <br />
              ({displayKpis.tahun})
            </span>
            <span className="admin-kpi-value">{displayKpis.negeri.toLocaleString('id-ID')}</span>
          </div>
          <div className="admin-kpi-card">
            <span className="admin-kpi-label">
              Jumlah Sekolah Swasta
              <br />
              ({displayKpis.tahun})
            </span>
            <span className="admin-kpi-value">{displayKpis.swasta.toLocaleString('id-ID')}</span>
          </div>
          <div className="admin-kpi-card">
            <span className="admin-kpi-label">
              Total Sekolah
              <br />
              ({displayKpis.tahun})
            </span>
            <span className="admin-kpi-value">{displayKpis.total.toLocaleString('id-ID')}</span>
          </div>
          <div className="admin-kpi-card">
            <span className="admin-kpi-label">
              Rasio Negeri
              <br />
              ({displayKpis.tahun})
            </span>
            <span className="admin-kpi-value rasio">{displayKpis.rasioNegeri}%</span>
          </div>
          <div className="admin-kpi-card">
            <span className="admin-kpi-label">
              Rasio Swasta
              <br />
              ({displayKpis.tahun})
            </span>
            <span className="admin-kpi-value rasio-swasta">{displayKpis.rasioSwasta}%</span>
          </div>
        </div>
      )}

      {/* --- KONTROL ADMIN (FILTER + SEARCH) --- */}
      <div className="admin-controls">
        <div className="filter-group">
          <label htmlFor="year-filter" className="filter-label">Filter per Tahun:</label>
          <select
            id="year-filter"
            className="filter-select"
            value={selectedYear}
            onChange={handleYearChange}
          >
            {yearList.map(year => (
              <option key={year} value={year}>{year}</option>
            ))}
          </select>
        </div>
        <div className="admin-search-bar">
          <label htmlFor="search-input" className="filter-label">Cari Nama Sekolah:</label>
          <input
            id="search-input"
            type="text"
            placeholder="Ketik nama sekolah..."
            className="admin-search-input"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
          />
        </div>
      </div>

      {/* Pagination */}
      <div className="admin-controls" style={{ justifyContent: 'flex-end', marginTop: '0px' }}>
        <div className="pagination">
          <button
            className="pagination-button"
            onClick={() => handlePageChange(currentPage - 1)}
            disabled={currentPage === 1}
          >
            &lt; Sebelumnya
          </button>
          <span className="pagination-info">
            Halaman {currentPage} dari {totalPages > 0 ? totalPages : 1}
          </span>
          <button
            className="pagination-button"
            onClick={() => handlePageChange(currentPage + 1)}
            disabled={currentPage === totalPages || totalItems === 0}
          >
            Berikutnya &gt;
          </button>
        </div>
      </div>

      {loading && <div>Memuat data...</div>}
      {error && <div style={{ color: 'red' }}>Error: {error}</div>}

      {/* Tabel Data (Sama) */}
      {!loading && !error && (
        <table className="admin-table">
          <thead>
            <tr>
              <th>NPSN</th>
              <th>Nama Sekolah</th>
              <th>Kecamatan</th>
              <th>Status</th>
              <th>S1/D4</th>
              <th>Non-S1</th>
              <th>Aksi</th>
            </tr>
          </thead>
          <tbody>
            {data.length === 0 && (
              <tr>
                <td colSpan="7" style={{ textAlign: 'center' }}>
                  {debouncedSearch ? `Tidak ada data ditemukan untuk "${debouncedSearch}"` : 'Tidak ada data ditemukan.'}
                </td>
              </tr>
            )}
            {data.map(item => (
              <tr key={item.id}>
                <td>{item.npsn_sekolah}</td>
                <td>{item.nama_sekolah}</td>
                <td>{item.kecamatan}</td>
                <td>{item.status_sekolah}</td>
                <td>{item.jumlah_s1_d4}</td>
                <td>{item.jumlah_non_s1}</td>
                <td>
                  <button
                    className="admin-button-delete"
                    onClick={() => handleDelete(item.id)}
                  >
                    Hapus
                  </button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      )}
    </div>
  );
}

export default AdminDashboard;