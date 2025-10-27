// src/AdminDashboard.jsx
import React, { useState, useEffect } from 'react';
import { supabase } from './supabaseClient';
import { useNavigate } from 'react-router-dom';
import Modal from 'react-modal';

const ITEMS_PER_PAGE = 20;

Modal.setAppElement('#root'); // Ensure this matches your root element ID

function AdminDashboard() {
  const navigate = useNavigate();
  const [loading, setLoading] = useState(true); // Main loading for table
  const [data, setData] = useState([]);
  const [error, setError] = useState(null);
  const [yearList, setYearList] = useState(['Semua Tahun']);
  const [selectedYear, setSelectedYear] = useState(''); // Init empty, set after fetch
  const [currentPage, setCurrentPage] = useState(1);
  const [totalItems, setTotalItems] = useState(0);
  const [searchQuery, setSearchQuery] = useState('');
  const [debouncedSearch, setDebouncedSearch] = useState('');
  const [kpiSourceData, setKpiSourceData] = useState([]);
  const [displayKpis, setDisplayKpis] = useState(null);
  const [kecamatanOptions, setKecamatanOptions] = useState([]);
  const [jenjangOptions] = useState(['PAUD', 'SD', 'SMP']); // Education levels

  // Edit Modal State
  const [isEditModalOpen, setIsEditModalOpen] = useState(false);
  const [editingItem, setEditingItem] = useState(null);
  const [editFormData, setEditFormData] = useState({
      nama_sekolah: '', kecamatan: '', status_sekolah: '', jenjang: '',
      jumlah_s1_kepsek: 0, jumlah_non_s1_kepsek: 0, jumlah_s1_guru: 0,
      jumlah_non_s1_guru: 0, jumlah_s1_tendik: 0, jumlah_non_s1_tendik: 0,
  });
  const [editModalLoading, setEditModalLoading] = useState(false);
  const [editModalError, setEditModalError] = useState(null);

  // Add Modal State
  const [isAddModalOpen, setIsAddModalOpen] = useState(false);
  const [newFormData, setNewFormData] = useState({
      npsn_sekolah: '', tahun: new Date().getFullYear(), nama_sekolah: '', kecamatan: '',
      status_sekolah: '', jenjang: '', jumlah_s1_kepsek: 0, jumlah_non_s1_kepsek: 0,
      jumlah_s1_guru: 0, jumlah_non_s1_guru: 0, jumlah_s1_tendik: 0, jumlah_non_s1_tendik: 0,
  });
  const [addModalLoading, setAddModalLoading] = useState(false);
  const [addModalError, setAddModalError] = useState(null);

  // Effect 1: Fetch initial data (Years, KPIs, Kecamatan list)
  useEffect(() => {
    let isMounted = true;
    async function fetchInitialData() {
       setLoading(true);
       setDisplayKpis(null);
      const { data: rpcData, error: rpcError } = await supabase.rpc('get_pertumbuhan_jumlah_sekolah');
       if (!isMounted) return;
      if (rpcData) {
        setKpiSourceData(rpcData);
        const unikTahun = [...new Set(rpcData.map(item => item.tahun))].sort((a,b) => b-a);
        const latestYear = unikTahun.length > 0 ? unikTahun[0].toString() : new Date().getFullYear().toString();
        setYearList(['Semua Tahun', ...unikTahun]);
        setSelectedYear(latestYear); // Set default year after fetching

        const nextYear = unikTahun.length > 0 ? parseInt(unikTahun[0]) + 1 : new Date().getFullYear() + 1;
         setNewFormData(prev => ({ // Initialize add form data here
            ...prev, // Keep potential previous state if needed, though likely fresh
            tahun: nextYear
          }));

        const unikKecamatan = [...new Set(rpcData.map(item => item.kecamatan).filter(kec => kec !== 'Semua Kecamatan'))].sort();
        setKecamatanOptions(unikKecamatan);
      } else {
        console.error("Gagal mengambil data KPI/Tahun/Kecamatan:", rpcError);
        setError("Gagal mengambil data awal.");
        setLoading(false); // Stop loading on initial data error
      }
    }
    fetchInitialData();
     return () => { isMounted = false; };
  }, []);

  // Effect 2: Calculate KPIs based on selectedYear
  useEffect(() => {
    if (kpiSourceData.length === 0 || !selectedYear) return; // Wait for selectedYear to be set

    let tahunTerpilih = selectedYear;
    if (tahunTerpilih === 'Semua Tahun' && yearList.length > 1 && yearList[1] !== 'Semua Tahun') {
      tahunTerpilih = yearList[1]; // Use latest year if 'Semua Tahun' selected
    } else if (tahunTerpilih === 'Semua Tahun') {
        setDisplayKpis(null); // No specific year for 'Semua Tahun' KPI
        return;
    }

    const kpiRow = kpiSourceData.find(d =>
      d.kecamatan === 'Semua Kecamatan' &&
      d.tahun.toString() === tahunTerpilih.toString()
    );

    if (kpiRow) {
       const negeri = kpiRow.total_negeri || 0;
       const swasta = kpiRow.total_swasta || 0;
       const total = negeri + swasta;
       const rasioNegeri = (total === 0) ? 0 : (negeri / total * 100);
       const rasioSwasta = (total === 0) ? 0 : (swasta / total * 100);
       setDisplayKpis({
         tahun: tahunTerpilih, negeri, swasta, total,
         rasioNegeri: rasioNegeri.toFixed(1), rasioSwasta: rasioSwasta.toFixed(1)
       });
    } else {
      setDisplayKpis(null); // No data found for the selected year
    }
  }, [selectedYear, kpiSourceData, yearList]);

  // Effect 3: Debounce search input
  useEffect(() => {
    const timerId = setTimeout(() => {
      setDebouncedSearch(searchQuery);
      setCurrentPage(1); // Reset page on new search
    }, 500);
    return () => { clearTimeout(timerId); };
  }, [searchQuery]);

  // Effect 4: Fetch table data based on filters/pagination/search
  useEffect(() => {
     // Don't fetch if selectedYear is still initializing
     if (!selectedYear) {
        // We might still be loading initial data, keep loading true?
        // setLoading(false); // Or maybe set loading false if year is truly unset
        return;
     }

    let isMounted = true;
    async function fetchData() {
      setLoading(true); // Indicate loading for table data fetch
      setError(null);
      const rangeFrom = (currentPage - 1) * ITEMS_PER_PAGE;
      const rangeTo = rangeFrom + ITEMS_PER_PAGE - 1;

      let query = supabase
        .from('data_historis_tahunan')
        .select('id, npsn_sekolah, nama_sekolah, kecamatan, status_sekolah, jenjang, jumlah_s1_kepsek, jumlah_non_s1_kepsek, jumlah_s1_guru, jumlah_non_s1_guru, jumlah_s1_tendik, jumlah_non_s1_tendik, tahun', { count: 'exact' });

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

       if (!isMounted) return; // Prevent state update if unmounted

      if (fetchError) {
        setError(fetchError.message);
        console.error('Error fetching data:', fetchError);
        setData([]); setTotalItems(0);
      } else {
        setData(fetchedData || []); setTotalItems(totalCount || 0);
      }
      setLoading(false); // Fetch complete
    }

    fetchData(); // Fetch immediately when dependencies change

     return () => { isMounted = false; };
  }, [currentPage, selectedYear, debouncedSearch]); // Removed kpiSourceData


  // --- Handlers ---

  const handleLogout = async () => {
    await supabase.auth.signOut();
    navigate('/login');
  };

  const handleDelete = async (id) => {
    if (!window.confirm('Apakah Anda YAKIN ingin menghapus data ini secara permanen?')) return;
    setLoading(true); setError(null);
    try {
      const { error: deleteError } = await supabase.from('data_historis_tahunan').delete().eq('id', id);
      if (deleteError) throw deleteError;

      const newTotalItems = totalItems - 1;
      const maxPage = Math.ceil(newTotalItems / ITEMS_PER_PAGE) || 1;
      const shouldGoBack = data.length === 1 && currentPage > 1;
      const finalPage = shouldGoBack ? currentPage - 1 : currentPage;
      const clampedPage = Math.min(finalPage, maxPage);

      // Optimistic UI update or trigger refetch
      setData(prevData => prevData.filter(item => item.id !== id));
      setTotalItems(newTotalItems);

      if (currentPage !== clampedPage) {
        setCurrentPage(clampedPage); // Changing page triggers refetch via useEffect
      } else {
        // If page doesn't change, manually trigger refetch
        const originalYear = selectedYear;
        setSelectedYear('');
        setTimeout(() => setSelectedYear(originalYear), 0);
      }

      alert('Data berhasil dihapus!');
    } catch (error) {
      alert('Gagal menghapus data: ' + error.message);
      console.error('Error deleting data:', error);
      setError('Gagal menghapus data: ' + error.message);
    } finally {
      setLoading(false); // Ensure loading stops even on error
    }
  };

  const handleYearChange = (e) => {
    setSelectedYear(e.target.value);
    setCurrentPage(1);
  };

   const handlePageChange = (newPage) => {
     const maxPage = totalPages > 0 ? totalPages : 1;
     if (newPage >= 1 && newPage <= maxPage) {
       setCurrentPage(newPage);
     }
   };

  // Edit Modal Handlers
  const openEditModal = (item) => {
    setEditingItem(item);
    setEditFormData({
        nama_sekolah: item.nama_sekolah || '', kecamatan: item.kecamatan || '',
        status_sekolah: item.status_sekolah || '', jenjang: item.jenjang || '',
        jumlah_s1_kepsek: item.jumlah_s1_kepsek ?? 0, jumlah_non_s1_kepsek: item.jumlah_non_s1_kepsek ?? 0,
        jumlah_s1_guru: item.jumlah_s1_guru ?? 0, jumlah_non_s1_guru: item.jumlah_non_s1_guru ?? 0,
        jumlah_s1_tendik: item.jumlah_s1_tendik ?? 0, jumlah_non_s1_tendik: item.jumlah_non_s1_tendik ?? 0,
      });
    setEditModalError(null); setIsEditModalOpen(true);
   };
  const closeEditModal = () => { setIsEditModalOpen(false); setEditingItem(null); setEditFormData({}); setEditModalLoading(false); setEditModalError(null); };
  const handleEditInputChange = (e) => {
    const { name, value, type } = e.target;
     const processedValue = type === 'number' ? (value === '' ? 0 : parseInt(value, 10)) : value;
     if (type === 'number' && processedValue < 0) return;
    setEditFormData(prev => ({ ...prev, [name]: processedValue }));
   };
  const handleSaveEdit = async (e) => {
     e.preventDefault(); if (!editingItem) return;
      if (!editFormData.nama_sekolah || !editFormData.kecamatan || !editFormData.status_sekolah || !editFormData.jenjang) { setEditModalError("Nama Sekolah, Kecamatan, Status, dan Jenjang tidak boleh kosong."); return; }
      if (Object.values(editFormData).some(val => typeof val === 'number' && val < 0)) { setEditModalError("Jumlah PTK tidak boleh negatif."); return; }

     setEditModalLoading(true); setEditModalError(null);
     try {
       const { data: updatedData, error: updateError } = await supabase.from('data_historis_tahunan')
         .update({
            nama_sekolah: editFormData.nama_sekolah, kecamatan: editFormData.kecamatan,
            status_sekolah: editFormData.status_sekolah, jenjang: editFormData.jenjang,
            jumlah_s1_kepsek: editFormData.jumlah_s1_kepsek, jumlah_non_s1_kepsek: editFormData.jumlah_non_s1_kepsek,
            jumlah_s1_guru: editFormData.jumlah_s1_guru, jumlah_non_s1_guru: editFormData.jumlah_non_s1_guru,
            jumlah_s1_tendik: editFormData.jumlah_s1_tendik, jumlah_non_s1_tendik: editFormData.jumlah_non_s1_tendik,
          }) .eq('id', editingItem.id).select().single();
       if (updateError) throw updateError;
       setData(prevData => prevData.map(item => (item.id === editingItem.id ? updatedData : item)));
       const { data: rpcData } = await supabase.rpc('get_pertumbuhan_jumlah_sekolah');
       if(rpcData) setKpiSourceData(rpcData); // Refetch KPIs after edit
       alert('Data berhasil diperbarui!'); closeEditModal();
     } catch (error) { setEditModalError('Gagal menyimpan perubahan: ' + error.message); console.error('Error updating data:', error);
     } finally { setEditModalLoading(false); }
    };

  // Add Modal Handlers
  const openAddModal = () => {
     const nextYear = yearList.length > 1 && yearList[1] !== 'Semua Tahun' ? parseInt(yearList[1]) + 1 : new Date().getFullYear() + 1;
      setNewFormData({ // Reset form data for adding
        npsn_sekolah: '', tahun: nextYear, nama_sekolah: '', kecamatan: '',
        status_sekolah: '', jenjang: '', jumlah_s1_kepsek: 0, jumlah_non_s1_kepsek: 0,
        jumlah_s1_guru: 0, jumlah_non_s1_guru: 0, jumlah_s1_tendik: 0, jumlah_non_s1_tendik: 0,
      });
     setAddModalError(null); setIsAddModalOpen(true);
   };
  const closeAddModal = () => { setIsAddModalOpen(false); setAddModalLoading(false); setAddModalError(null); };
  const handleNewInputChange = (e) => {
    const { name, value, type } = e.target;
     const processedValue = type === 'number' ? (value === '' ? 0 : parseInt(value, 10)) : value;
     if (type === 'number' && processedValue < 0) return;
    setNewFormData(prev => ({ ...prev, [name]: processedValue }));
   };
 const handleAddNewData = async (e) => {
     e.preventDefault();
      if (!newFormData.npsn_sekolah || !newFormData.tahun || !newFormData.nama_sekolah || !newFormData.kecamatan || !newFormData.status_sekolah || !newFormData.jenjang) { setAddModalError("Semua field kecuali jumlah guru wajib diisi."); return; }
      if (Object.values(newFormData).slice(6).some(val => typeof val === 'number' && val < 0)) { setAddModalError("Jumlah PTK tidak boleh negatif."); return; }

     setAddModalLoading(true); setAddModalError(null);
     try {
         // Ensure school exists in 'sekolah' table (needed for trigger or direct FK)
         const { data: schoolExists } = await supabase.from('sekolah').select('npsn').eq('npsn', newFormData.npsn_sekolah.trim()).maybeSingle();
         if (!schoolExists) {
            const { error: schoolInsertError } = await supabase.from('sekolah').insert({ npsn: newFormData.npsn_sekolah.trim(), name_awal: newFormData.nama_sekolah.trim() });
             if (schoolInsertError && schoolInsertError.code !== '23505') { throw new Error(`Gagal mendaftarkan sekolah baru: ${schoolInsertError.message}`); }
         }

       // Insert the new historical data
       const { data: insertedData, error: insertError } = await supabase.from('data_historis_tahunan')
         .insert([ {
            npsn_sekolah: newFormData.npsn_sekolah.trim(), tahun: newFormData.tahun, nama_sekolah: newFormData.nama_sekolah.trim(),
            kecamatan: newFormData.kecamatan, status_sekolah: newFormData.status_sekolah, jenjang: newFormData.jenjang,
            jumlah_s1_kepsek: newFormData.jumlah_s1_kepsek, jumlah_non_s1_kepsek: newFormData.jumlah_non_s1_kepsek,
            jumlah_s1_guru: newFormData.jumlah_s1_guru, jumlah_non_s1_guru: newFormData.jumlah_non_s1_guru,
            jumlah_s1_tendik: newFormData.jumlah_s1_tendik, jumlah_non_s1_tendik: newFormData.jumlah_non_s1_tendik,
          } ]).select().single();

       if (insertError) {
         if (insertError.code === '23505') { setAddModalError(`Error: Data untuk NPSN ${newFormData.npsn_sekolah} pada tahun ${newFormData.tahun} sudah ada.`); }
         else { throw insertError; }
       } else {
           const newYearStr = insertedData.tahun.toString();
           // Force refetch to update table correctly after add
           const originalYear = selectedYear;
           setSelectedYear('');
           setTimeout(() => setSelectedYear(originalYear), 0);

           // Re-fetch aggregate data to update KPIs and year list
            const { data: rpcData } = await supabase.rpc('get_pertumbuhan_jumlah_sekolah');
            if(rpcData) {
                 setKpiSourceData(rpcData);
                 const unikTahun = [...new Set(rpcData.map(item => item.tahun))].sort((a,b) => b-a);
                 const yearStrList = unikTahun.map(String);
                 if (!yearStrList.includes(newYearStr)) { setYearList(['Semua Tahun', newYearStr, ...yearStrList]); }
                 else { setYearList(['Semua Tahun', ...yearStrList]); }
            }

           alert('Data baru berhasil ditambahkan!');
           closeAddModal();
       }
     } catch (error) {
        if (!addModalError) { setAddModalError('Gagal menambahkan data: ' + error.message); }
       console.error('Error inserting data:', error);
     } finally { setAddModalLoading(false); }
    };

  const totalPages = Math.ceil(totalItems / ITEMS_PER_PAGE);

  // --- Tampilan (RENDER) ---
  if (!selectedYear) { // Show initial loading until selectedYear is determined
      return <div style={{ padding: '30px', fontFamily: 'sans-serif', textAlign: 'center' }}>Inisialisasi...</div>;
  }

  return (
    <div className="dashboard-container">
      {/* Header */}
      <div className="admin-header">
        <h1>Manajemen Data Pendidik</h1>
        <button onClick={handleLogout} className="admin-logout-button"> Logout </button>
      </div>

      {/* KPI ADMIN */}
      {displayKpis ? (
        <div className="admin-kpi-container">
          <div className="admin-kpi-card"><span className="admin-kpi-label">Jumlah Sekolah Negeri<br />({displayKpis.tahun})</span><span className="admin-kpi-value">{displayKpis.negeri.toLocaleString('id-ID')}</span></div>
          <div className="admin-kpi-card"><span className="admin-kpi-label">Jumlah Sekolah Swasta<br />({displayKpis.tahun})</span><span className="admin-kpi-value">{displayKpis.swasta.toLocaleString('id-ID')}</span></div>
          <div className="admin-kpi-card"><span className="admin-kpi-label">Total Sekolah<br />({displayKpis.tahun})</span><span className="admin-kpi-value">{displayKpis.total.toLocaleString('id-ID')}</span></div>
          <div className="admin-kpi-card"><span className="admin-kpi-label">Rasio Negeri<br />({displayKpis.tahun})</span><span className="admin-kpi-value rasio">{displayKpis.rasioNegeri}%</span></div>
          <div className="admin-kpi-card"><span className="admin-kpi-label">Rasio Swasta<br />({displayKpis.tahun})</span><span className="admin-kpi-value rasio-swasta">{displayKpis.rasioSwasta}%</span></div>
        </div>
      ) : (
         <div className="admin-kpi-container" style={{gridTemplateColumns: '1fr'}}>
           <div className="admin-kpi-card" style={{textAlign: 'center'}}>
             {loading ? 'Memuat data KPI...' : 'Data KPI tidak tersedia untuk tahun ini.'}
           </div>
         </div>
       )}

      {/* KONTROL ADMIN (FILTER + SEARCH) */}
      <div className="admin-controls">
        <div className="filter-group">
          <label htmlFor="year-filter" className="filter-label">Filter per Tahun:</label>
          <select id="year-filter" className="filter-select" value={selectedYear} onChange={handleYearChange}>
            {yearList.map(year => (<option key={year} value={year}>{year}</option>))}
          </select>
        </div>
        <div className="admin-search-bar">
          <label htmlFor="search-input" className="filter-label">Cari Nama Sekolah:</label>
          <input id="search-input" type="text" placeholder="Ketik nama sekolah..." className="admin-search-input" value={searchQuery} onChange={(e) => setSearchQuery(e.target.value)} />
        </div>
      </div>

      {/* KONTROL ADMIN BARIS KEDUA (ADD BUTTON + PAGINATION) */}
      <div className="admin-controls" style={{ justifyContent: 'space-between', marginTop: '0px' }}>
         <div className="filter-group">
             <button onClick={openAddModal} className="admin-add-button" disabled={addModalLoading || editModalLoading}>
               + Tambah Data Baru
             </button>
         </div>
        <div className="pagination">
          <button className="pagination-button" onClick={() => handlePageChange(currentPage - 1)} disabled={currentPage === 1 || loading} > &lt; Sebelumnya </button>
          <span className="pagination-info"> Halaman {currentPage} dari {totalPages > 0 ? totalPages : 1} ({totalItems} item) </span>
          <button className="pagination-button" onClick={() => handlePageChange(currentPage + 1)} disabled={currentPage === totalPages || totalItems === 0 || loading} > Berikutnya &gt; </button>
        </div>
      </div>

      {/* Loading/Error Indicators */}
      {loading && <div style={{ textAlign: 'center', padding: '20px' }}>Memuat data tabel...</div>}
      {error && <div style={{ color: 'red', textAlign: 'center', padding: '20px' }}>Error: {error}</div>}

      {/* TABEL DATA */}
      {!loading && !error && (
        <table className="admin-table">
          <thead>
            <tr>
              <th>NPSN</th><th>Nama Sekolah</th><th>Kecamatan</th><th>Status</th><th>Jenjang</th>
              <th>KS S1</th><th>KS NS1</th><th>Guru S1</th><th>Guru NS1</th><th>Tendik S1</th><th>Tendik NS1</th>
              <th>Aksi</th>
            </tr>
          </thead>
          <tbody>
            {data.length === 0 ? ( <tr><td colSpan="12" style={{ textAlign: 'center' }}>{debouncedSearch ? `Tidak ada data ditemukan untuk "${debouncedSearch}"` : (selectedYear !== 'Semua Tahun' ? `Tidak ada data untuk tahun ${selectedYear}` : 'Tidak ada data ditemukan.')}</td></tr>)
             : ( data.map(item => ( <tr key={item.id}><td>{item.npsn_sekolah}</td><td>{item.nama_sekolah}</td><td>{item.kecamatan}</td><td>{item.status_sekolah}</td><td>{item.jenjang}</td><td>{item.jumlah_s1_kepsek}</td><td>{item.jumlah_non_s1_kepsek}</td><td>{item.jumlah_s1_guru}</td><td>{item.jumlah_non_s1_guru}</td><td>{item.jumlah_s1_tendik}</td><td>{item.jumlah_non_s1_tendik}</td><td><button className="admin-button-edit" onClick={() => openEditModal(item)} disabled={addModalLoading || editModalLoading}>Edit</button><button className="admin-button-delete" onClick={() => handleDelete(item.id)} disabled={addModalLoading || editModalLoading}>Hapus</button></td></tr>)))}
          </tbody>
        </table>
      )}

      {/* MODAL EDIT */}
      <Modal isOpen={isEditModalOpen} onRequestClose={closeEditModal} contentLabel="Edit Data Pendidik" className="modal-content" overlayClassName="ReactModal__Overlay" shouldCloseOnOverlayClick={!editModalLoading} >
        {editingItem && ( <> <div className="modal-header"><h2 className="modal-title">Edit Data - {editingItem.nama_sekolah} ({editingItem.tahun})</h2><button onClick={closeEditModal} className="modal-close-button" disabled={editModalLoading}>&times;</button></div><form onSubmit={handleSaveEdit} className="modal-form"><div><label>NPSN:</label> {editingItem.npsn_sekolah}</div><div><label>Tahun:</label> {editingItem.tahun}</div><hr/><div><label htmlFor="edit_nama_sekolah">Nama Sekolah:</label><input type="text" id="edit_nama_sekolah" name="nama_sekolah" value={editFormData.nama_sekolah || ''} onChange={handleEditInputChange} required /></div><div><label htmlFor="edit_kecamatan">Kecamatan:</label><select id="edit_kecamatan" name="kecamatan" value={editFormData.kecamatan || ''} onChange={handleEditInputChange} required className="filter-select"><option value="">-- Pilih Kecamatan --</option>{kecamatanOptions.map(kec => (<option key={kec} value={kec}>{kec}</option>))}</select></div><div><label htmlFor="edit_status_sekolah">Status Sekolah:</label><select id="edit_status_sekolah" name="status_sekolah" value={editFormData.status_sekolah || ''} onChange={handleEditInputChange} required ><option value="">-- Pilih Status --</option><option value="Negeri">Negeri</option><option value="Swasta">Swasta</option></select></div><div><label htmlFor="edit_jenjang">Jenjang:</label><input type="text" id="edit_jenjang" name="jenjang" value={editFormData.jenjang || ''} readOnly disabled style={{backgroundColor: '#eee'}}/></div><div style={{display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '10px 15px', marginTop: '10px'}}><div><label htmlFor="edit_jumlah_s1_kepsek">Kepsek S1/D4:</label><input type="number" id="edit_jumlah_s1_kepsek" name="jumlah_s1_kepsek" value={editFormData.jumlah_s1_kepsek} onChange={handleEditInputChange} min="0" required /></div><div><label htmlFor="edit_jumlah_non_s1_kepsek">Kepsek Non-S1:</label><input type="number" id="edit_jumlah_non_s1_kepsek" name="jumlah_non_s1_kepsek" value={editFormData.jumlah_non_s1_kepsek} onChange={handleEditInputChange} min="0" required /></div><div><label htmlFor="edit_jumlah_s1_guru">Guru S1/D4:</label><input type="number" id="edit_jumlah_s1_guru" name="jumlah_s1_guru" value={editFormData.jumlah_s1_guru} onChange={handleEditInputChange} min="0" required /></div><div><label htmlFor="edit_jumlah_non_s1_guru">Guru Non-S1:</label><input type="number" id="edit_jumlah_non_s1_guru" name="jumlah_non_s1_guru" value={editFormData.jumlah_non_s1_guru} onChange={handleEditInputChange} min="0" required /></div><div><label htmlFor="edit_jumlah_s1_tendik">Tendik S1/D4:</label><input type="number" id="edit_jumlah_s1_tendik" name="jumlah_s1_tendik" value={editFormData.jumlah_s1_tendik} onChange={handleEditInputChange} min="0" required /></div><div><label htmlFor="edit_jumlah_non_s1_tendik">Tendik Non-S1:</label><input type="number" id="edit_jumlah_non_s1_tendik" name="jumlah_non_s1_tendik" value={editFormData.jumlah_non_s1_tendik} onChange={handleEditInputChange} min="0" required /></div></div>{editModalError && <p className="modal-error">{editModalError}</p>}<div className="modal-footer"><button type="button" onClick={closeEditModal} className="modal-button modal-button-cancel" disabled={editModalLoading} > Batal </button><button type="submit" className="modal-button modal-button-save" disabled={editModalLoading} > {editModalLoading ? 'Menyimpan...' : 'Simpan Perubahan'} </button></div></form></>)}
      </Modal>

      {/* MODAL TAMBAH BARU */}
      <Modal isOpen={isAddModalOpen} onRequestClose={closeAddModal} contentLabel="Tambah Data Pendidik Baru" className="modal-content" overlayClassName="ReactModal__Overlay" shouldCloseOnOverlayClick={!addModalLoading} >
          <> <div className="modal-header"><h2 className="modal-title">Tambah Data Baru</h2><button onClick={closeAddModal} className="modal-close-button" disabled={addModalLoading}>&times;</button></div><form onSubmit={handleAddNewData} className="modal-form"><div><label htmlFor="add_npsn_sekolah">NPSN Sekolah:</label><input type="text" id="add_npsn_sekolah" name="npsn_sekolah" value={newFormData.npsn_sekolah} onChange={handleNewInputChange} required placeholder="Masukkan NPSN"/></div><div><label htmlFor="add_tahun">Tahun Data:</label><input type="number" id="add_tahun" name="tahun" value={newFormData.tahun} onChange={handleNewInputChange} required placeholder="YYYY" min="2000" max="2100"/></div><div><label htmlFor="add_nama_sekolah">Nama Sekolah:</label><input type="text" id="add_nama_sekolah" name="nama_sekolah" value={newFormData.nama_sekolah} onChange={handleNewInputChange} required placeholder="Masukkan Nama Sekolah"/></div><div><label htmlFor="add_kecamatan">Kecamatan:</label><select id="add_kecamatan" name="kecamatan" value={newFormData.kecamatan} onChange={handleNewInputChange} required className="filter-select"><option value="">-- Pilih Kecamatan --</option>{kecamatanOptions.map(kec => (<option key={kec} value={kec}>{kec}</option>))}</select></div><div><label htmlFor="add_status_sekolah">Status Sekolah:</label><select id="add_status_sekolah" name="status_sekolah" value={newFormData.status_sekolah} onChange={handleNewInputChange} required><option value="">-- Pilih Status --</option><option value="Negeri">Negeri</option><option value="Swasta">Swasta</option></select></div><div><label htmlFor="add_jenjang">Jenjang:</label><select id="add_jenjang" name="jenjang" value={newFormData.jenjang} onChange={handleNewInputChange} required><option value="">-- Pilih Jenjang --</option>{jenjangOptions.map(j => (<option key={j} value={j}>{j}</option>))}</select></div><div style={{display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '10px 15px', marginTop: '10px'}}><div><label htmlFor="add_jumlah_s1_kepsek">Kepsek S1/D4:</label><input type="number" id="add_jumlah_s1_kepsek" name="jumlah_s1_kepsek" value={newFormData.jumlah_s1_kepsek} onChange={handleNewInputChange} min="0" required /></div><div><label htmlFor="add_jumlah_non_s1_kepsek">Kepsek Non-S1:</label><input type="number" id="add_jumlah_non_s1_kepsek" name="jumlah_non_s1_kepsek" value={newFormData.jumlah_non_s1_kepsek} onChange={handleNewInputChange} min="0" required /></div><div><label htmlFor="add_jumlah_s1_guru">Guru S1/D4:</label><input type="number" id="add_jumlah_s1_guru" name="jumlah_s1_guru" value={newFormData.jumlah_s1_guru} onChange={handleNewInputChange} min="0" required /></div><div><label htmlFor="add_jumlah_non_s1_guru">Guru Non-S1:</label><input type="number" id="add_jumlah_non_s1_guru" name="jumlah_non_s1_guru" value={newFormData.jumlah_non_s1_guru} onChange={handleNewInputChange} min="0" required /></div><div><label htmlFor="add_jumlah_s1_tendik">Tendik S1/D4:</label><input type="number" id="add_jumlah_s1_tendik" name="jumlah_s1_tendik" value={newFormData.jumlah_s1_tendik} onChange={handleNewInputChange} min="0" required /></div><div><label htmlFor="add_jumlah_non_s1_tendik">Tendik Non-S1:</label><input type="number" id="add_jumlah_non_s1_tendik" name="jumlah_non_s1_tendik" value={newFormData.jumlah_non_s1_tendik} onChange={handleNewInputChange} min="0" required /></div></div>{addModalError && <p className="modal-error">{addModalError}</p>}<div className="modal-footer"><button type="button" onClick={closeAddModal} className="modal-button modal-button-cancel" disabled={addModalLoading}> Batal </button><button type="submit" className="modal-button modal-button-save" disabled={addModalLoading}> {addModalLoading ? 'Menyimpan...' : 'Tambah Data'} </button></div></form></>
      </Modal>

    </div>
  );
}

export default AdminDashboard;