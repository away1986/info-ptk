// src/DashboardPertumbuhan.jsx
import React, { useState, useEffect } from 'react';
import { supabase } from './supabaseClient';
import {
  Chart as ChartJS,
  CategoryScale,
  LinearScale,
  PointElement,
  LineElement,
  Title,
  Tooltip,
  Legend,
} from 'chart.js';
import { Line } from 'react-chartjs-2';

ChartJS.register(
  CategoryScale,
  LinearScale,
  PointElement,
  LineElement,
  Title,
  Tooltip,
  Legend
);

// --- Komponen Dashboard ---
function DashboardPertumbuhan() {
  // --- State ---
  const [loading, setLoading] = useState(true);
  const [initialLoad, setInitialLoad] = useState(true); // Flag for initial loading message
  const [allTeacherData, setAllTeacherData] = useState([]);
  const [kecamatanList, setKecamatanList] = useState([]);
  const [selectedKecamatan, setSelectedKecamatan] = useState('');
  const [viewMode, setViewMode] = useState('total');
  const [yAxisLabel, setYAxisLabel] = useState('Jumlah Pendidik');
  const [yearList, setYearList] = useState([]);
  const [selectedYear, setSelectedYear] = useState('Semua Tahun');
  const [kpiTeacherData, setKpiTeacherData] = useState(null);
  const [allSchoolData, setAllSchoolData] = useState([]);
  const [kpiSchoolData, setKpiSchoolData] = useState(null);
  const [teacherChartData, setTeacherChartData] = useState({ labels: [], datasets: [] });
  const [schoolChartData, setSchoolChartData] = useState({ labels: [], datasets: [] });
  const [selectedStatus, setSelectedStatus] = useState('Semua');

  // --- State Baru: Jenjang & Jenis PTK ---
  const [jenjangOptions, setJenjangOptions] = useState(['Semua Jenjang', 'PAUD', 'SD', 'SMP']); // Default options
  const [selectedJenjang, setSelectedJenjang] = useState('PAUD'); // Default ke PAUD
  const [jenisPtkOptions, setJenisPtkOptions] = useState(['Semua PTK', 'Kepsek', 'Guru', 'Tendik']);
  const [selectedJenisPtk, setSelectedJenisPtk] = useState('Semua PTK'); // Default ke Semua

  // --- EFEK 1: Ambil Data Awal (Sekarang mengirim filter awal) ---
  useEffect(() => {
    async function fetchData() {
      setLoading(true);
      setInitialLoad(true); // Show initial loading message

      // Tentukan parameter filter awal (hanya jenjang PAUD)
      const jenjangFilter = selectedJenjang === 'Semua Jenjang' ? null : selectedJenjang;
      const jenisPtkFilter = selectedJenisPtk === 'Semua PTK' ? null : selectedJenisPtk;

      // Panggil RPC dengan parameter
      const [teacherResult, schoolResult] = await Promise.all([
        supabase.rpc('get_pertumbuhan_kecamatan', {
          p_jenjang: jenjangFilter,
          p_jenis_ptk: jenisPtkFilter
        }),
        supabase.rpc('get_pertumbuhan_jumlah_sekolah', {
          p_jenjang: jenjangFilter
        })
      ]);

      const { data: teacherData, error: teacherError } = teacherResult;
      const { data: schoolData, error: schoolError } = schoolResult;

      if (teacherError) console.error('Error fetching teacher data:', teacherError);
      else if (teacherData) setAllTeacherData(teacherData);

      if (schoolError) console.error('Error fetching school data:', schoolError);
      else if (schoolData) setAllSchoolData(schoolData);

      // Setup filter dropdowns (hanya perlu sekali)
      if (teacherData && teacherData.length > 0) {
        const unikKecamatan = [...new Set(teacherData.map(item => item.kecamatan))].sort();
        const finalKecamatanList = ['Semua Kecamatan', ...unikKecamatan.filter(k => k !== 'Semua Kecamatan')];
        setKecamatanList(finalKecamatanList);
        // Set default kecamatan ke 'Semua Kecamatan' setelah list diisi
        setSelectedKecamatan(finalKecamatanList[0]);


        const unikTahun = [...new Set(teacherData.map(item => item.tahun))].sort((a,b) => b-a);
        const latestYear = unikTahun.length > 0 ? unikTahun[0].toString() : 'Semua Tahun';
        setYearList(['Semua Tahun', ...unikTahun]);
         // Set selectedYear ke tahun terbaru hanya jika belum diset dari data sebelumnya
         if (selectedYear === 'Semua Tahun' && unikTahun.length > 0) {
            setSelectedYear(latestYear);
         }
      } else {
        // Handle case no data
        setKecamatanList(['Semua Kecamatan']);
        setSelectedKecamatan('Semua Kecamatan'); // Set default even if empty
        setYearList(['Semua Tahun']);
      }

      setLoading(false);
      setInitialLoad(false); // Hide initial loading message
    }
    fetchData();
    // Dependency array kosong agar hanya jalan sekali saat mount
  }, []); // Hanya run on mount

  // --- EFEK 2: Ambil Ulang Data Saat Filter Berubah ---
   useEffect(() => {
    // Jangan fetch jika sedang initial load atau jika filter kecamatan belum diset
    if (initialLoad || !selectedKecamatan) return;

    async function refetchData() {
        setLoading(true); // Tampilkan loading indicator

        const jenjangFilter = selectedJenjang === 'Semua Jenjang' ? null : selectedJenjang;
        const jenisPtkFilter = selectedJenisPtk === 'Semua PTK' ? null : selectedJenisPtk;

        const [teacherResult, schoolResult] = await Promise.all([
            supabase.rpc('get_pertumbuhan_kecamatan', {
            p_jenjang: jenjangFilter,
            p_jenis_ptk: jenisPtkFilter
            }),
            supabase.rpc('get_pertumbuhan_jumlah_sekolah', {
            p_jenjang: jenjangFilter
            })
        ]);

        const { data: teacherData, error: teacherError } = teacherResult;
        const { data: schoolData, error: schoolError } = schoolResult;

        if (teacherError) console.error('Error refetching teacher data:', teacherError);
        else if (teacherData) setAllTeacherData(teacherData);
        else setAllTeacherData([]); // Clear data if error or null

        if (schoolError) console.error('Error refetching school data:', schoolError);
        else if (schoolData) setAllSchoolData(schoolData);
        else setAllSchoolData([]); // Clear data if error or null

        setLoading(false);
    }

     refetchData();
   }, [selectedJenjang, selectedJenisPtk, initialLoad, selectedKecamatan]); // Tambahkan selectedKecamatan

  // --- EFEK 3: Update Grafik & KPI (Sekarang memantau lebih banyak state) ---
  useEffect(() => {
    // Tunggu data baru setelah filter berubah atau loading selesai
     if (!selectedKecamatan || loading) {
       // Clear charts and KPIs while loading or if kecamatan is not set
       setTeacherChartData({ labels: [], datasets: [] });
       setSchoolChartData({ labels: [], datasets: [] });
       setKpiTeacherData(null);
       setKpiSchoolData(null);
       return;
     }


    // 1. Olah Data Pendidik
    const filteredTeacherData = allTeacherData
      .filter(item => item.kecamatan === selectedKecamatan)
      .sort((a, b) => a.tahun - b.tahun);

    if (filteredTeacherData.length === 0) {
      setTeacherChartData({ labels: [], datasets: [] });
      setKpiTeacherData(null);
    } else {
      updateTeacherData(filteredTeacherData);
    }

    // 2. Olah Data Sekolah
    const filteredSchoolData = allSchoolData
      .filter(item => item.kecamatan === selectedKecamatan)
      .sort((a, b) => a.tahun - b.tahun);

    if (filteredSchoolData.length === 0) {
      setSchoolChartData({ labels: [], datasets: [] });
      setKpiSchoolData(null);
    } else {
      updateSchoolData(filteredSchoolData);
    }
  }, [selectedKecamatan, allTeacherData, allSchoolData, viewMode, selectedYear, selectedStatus, loading]); // Tambahkan loading dependency


  // --- Fungsi Helper Pendidik (LOGIKA DIUPDATE SESUAI RPC BARU) ---
  function updateTeacherData(filteredData) {
    let dataIni, dataLalu;
    let labelTahunIni, labelTahunLalu;

     // Kolom S1 dan NonS1 sekarang ditentukan oleh filter Status dan Jenis PTK
     const getS1Column = () => {
         // Cek JENIS PTK dulu
         if (selectedJenisPtk === 'Kepsek') return 's1_kepsek';
         if (selectedJenisPtk === 'Guru') return 's1_guru';
         if (selectedJenisPtk === 'Tendik') return 's1_tendik';
         // Jika Semua PTK, baru cek STATUS
         return selectedStatus === 'Negeri' ? 'total_s1_d4_negeri' :
                selectedStatus === 'Swasta' ? 'total_s1_d4_swasta' :
                'total_s1_d4'; // Default ke total gabungan
     };
      const getNonS1Column = () => {
         if (selectedJenisPtk === 'Kepsek') return 'non_s1_kepsek';
         if (selectedJenisPtk === 'Guru') return 'non_s1_guru';
         if (selectedJenisPtk === 'Tendik') return 'non_s1_tendik';
          // Jika Semua PTK, baru cek STATUS
         return selectedStatus === 'Negeri' ? 'total_non_s1_negeri' :
                selectedStatus === 'Swasta' ? 'total_non_s1_swasta' :
                'total_non_s1'; // Default ke total gabungan
     };


     const s1Col = getS1Column();
     const nonS1Col = getNonS1Column();


    let effectiveSelectedYear = selectedYear;
    if (selectedYear === 'Semua Tahun' && yearList.length > 1 && yearList[1] !== 'Semua Tahun') { // Ensure yearList[1] is a valid year
        effectiveSelectedYear = yearList[1]; // Use the latest year for KPI
    }


    if (selectedYear === 'Semua Tahun' && filteredData.length > 0) {
      dataIni = filteredData[filteredData.length - 1];
      dataLalu = filteredData[0];
      labelTahunIni = dataIni?.tahun;
      labelTahunLalu = dataLalu?.tahun;
    } else if (selectedYear !== 'Semua Tahun') {
      const tahunIni = parseInt(effectiveSelectedYear);
      dataIni = filteredData.find(d => d.tahun === tahunIni);
      dataLalu = filteredData.find(d => d.tahun === tahunIni - 1);
      labelTahunIni = tahunIni;
      labelTahunLalu = tahunIni - 1;
    } else {
        // Handle case where selectedYear is 'Semua Tahun' but no data exists
         dataIni = null;
         dataLalu = null;
         labelTahunIni = 'N/A';
         labelTahunLalu = 'N/A';
    }


    if (dataIni) {
      const s1_ini = dataIni[s1Col] || 0;
      const non_s1_ini = dataIni[nonS1Col] || 0;
      // Total ini harus dihitung dari SEMUA jenis PTK jika filter PTK tidak aktif
       const total_ini = (selectedJenisPtk === 'Semua PTK')
           ? (dataIni['total_s1_d4'] || 0) + (dataIni['total_non_s1'] || 0) // Gunakan total dari RPC
           : s1_ini + non_s1_ini; // Gunakan total dari jenis PTK terpilih

      const s1_lalu = dataLalu ? (dataLalu[s1Col] || 0) : 0;
      const non_s1_lalu = dataLalu ? (dataLalu[nonS1Col] || 0) : 0;
       const total_lalu = dataLalu
            ? (selectedJenisPtk === 'Semua PTK'
                ? (dataLalu['total_s1_d4'] || 0) + (dataLalu['total_non_s1'] || 0)
                : s1_lalu + non_s1_lalu)
            : 0;

      const absolut = s1_ini - s1_lalu; // Pertumbuhan S1
      const persen = (s1_lalu === 0) ? (s1_ini > 0 ? 100.0 : 0.0) : ((absolut / s1_lalu) * 100);
      // Rasio kenaikan S1 terhadap TOTAL Pendidik (Semua Jenis PTK) di tahun ini
       const total_pendidik_tahun_ini_all_ptk = (dataIni['total_s1_d4'] || 0) + (dataIni['total_non_s1'] || 0);
      const rasioKenaikan = (total_pendidik_tahun_ini_all_ptk === 0) ? 0.0 : ((absolut / total_pendidik_tahun_ini_all_ptk) * 100);


      setKpiTeacherData({
        labelTahunIni: labelTahunIni || 'N/A', s1_ini, non_s1_ini, total_ini,
        labelTahunLalu: labelTahunLalu || 'N/A', s1_lalu, non_s1_lalu, total_lalu,
        absolut, persen: persen.toFixed(1), rasioKenaikan: rasioKenaikan.toFixed(1)
      });
    } else {
      setKpiTeacherData(null);
    }

    // Update Grafik Garis Pendidik
    const labels = filteredData.map(item => item.tahun);
    let dataPoints = [];
    let statusLabel = selectedStatus !== 'Semua' ? ` ${selectedStatus}` : '';
     let ptkLabel = selectedJenisPtk !== 'Semua PTK' ? ` (${selectedJenisPtk})` : '';
     let jenjangLabel = selectedJenjang !== 'Semua Jenjang' ? ` Jenjang ${selectedJenjang}` : '';

    let newYAxisLabel = `Jumlah Pendidik${statusLabel}${ptkLabel}${jenjangLabel}`;
    let newLabel = `Total S1/D4${statusLabel}${ptkLabel}${jenjangLabel} di ${selectedKecamatan}`;


    if (viewMode === 'total') {
      dataPoints = filteredData.map(item => item[s1Col] || 0);
      newYAxisLabel = `Jumlah Pendidik${statusLabel}${ptkLabel}${jenjangLabel}`;
    } else {
      newYAxisLabel = `Pertumbuhan (%) ${statusLabel}${ptkLabel}${jenjangLabel}`;
      newLabel = `Pertumbuhan S1/D4 (%) ${statusLabel}${ptkLabel}${jenjangLabel} di ${selectedKecamatan}`;
      const baseValue = filteredData[0] ? (filteredData[0][s1Col] || 0) : 0;
      dataPoints = filteredData.map(item => {
        const currentValue = item[s1Col] || 0;
        if (baseValue === 0) return currentValue > 0 ? 100.0 : 0.0;
        const growth = ((currentValue - baseValue) / baseValue) * 100;
        return growth.toFixed(2);
      });
    }

    setYAxisLabel(newYAxisLabel);
    setTeacherChartData({
      labels: labels,
      datasets: [{
        label: newLabel, data: dataPoints,
        borderColor: viewMode === 'total' ? 'rgb(75, 192, 192)' : 'rgb(255, 99, 132)',
        backgroundColor: viewMode === 'total' ? 'rgba(75, 192, 192, 0.5)' : 'rgba(255, 99, 132, 0.5)',
        tension: 0.1,
      }],
    });
  }

  // --- Fungsi Helper Sekolah ---
  function updateSchoolData(filteredData) {
    let dataIni, dataLalu;
    let labelTahunIni, labelTahunLalu;

    let effectiveSelectedYear = selectedYear;
     if (selectedYear === 'Semua Tahun' && yearList.length > 1 && yearList[1] !== 'Semua Tahun') {
        effectiveSelectedYear = yearList[1];
    }

    if (selectedYear === 'Semua Tahun' && filteredData.length > 0) {
      dataIni = filteredData[filteredData.length - 1];
      dataLalu = filteredData[0];
      labelTahunIni = dataIni?.tahun;
      labelTahunLalu = dataLalu?.tahun;
    } else if (selectedYear !== 'Semua Tahun') {
      const tahunIni = parseInt(effectiveSelectedYear);
      dataIni = filteredData.find(d => d.tahun === tahunIni);
      dataLalu = filteredData.find(d => d.tahun === tahunIni - 1);
      labelTahunIni = tahunIni;
      labelTahunLalu = tahunIni - 1;
    } else {
         dataIni = null;
         dataLalu = null;
         labelTahunIni = 'N/A';
         labelTahunLalu = 'N/A';
    }


    if (dataIni) {
      const total_ini_negeri = dataIni.total_negeri || 0;
      const total_ini_swasta = dataIni.total_swasta || 0;
      const total_ini = total_ini_negeri + total_ini_swasta;
      const total_lalu_negeri = dataLalu ? (dataLalu.total_negeri || 0) : 0;
      const total_lalu_swasta = dataLalu ? (dataLalu.total_swasta || 0) : 0;
      const total_lalu = total_lalu_negeri + total_lalu_swasta;
      const absolut = total_ini - total_lalu;

      setKpiSchoolData({
        labelTahunIni: labelTahunIni || 'N/A', total_ini,
        labelTahunLalu: labelTahunLalu || 'N/A', total_lalu,
        absolut
      });
    } else {
      setKpiSchoolData(null);
    }

    // Update Grafik Garis Sekolah
     let jenjangLabel = selectedJenjang !== 'Semua Jenjang' ? ` Jenjang ${selectedJenjang}` : '';
    const labels = filteredData.map(item => item.tahun);
    const dataPointsNegeri = filteredData.map(item => item.total_negeri || 0);
    const dataPointsSwasta = filteredData.map(item => item.total_swasta || 0);

    setSchoolChartData({
      labels: labels,
      datasets: [
        {
          label: `Sekolah Negeri (${selectedKecamatan})${jenjangLabel}`, data: dataPointsNegeri,
          borderColor: 'rgb(54, 162, 235)', backgroundColor: 'rgba(54, 162, 235, 0.5)', tension: 0.1,
        },
        {
          label: `Sekolah Swasta (${selectedKecamatan})${jenjangLabel}`, data: dataPointsSwasta,
          borderColor: 'rgb(255, 99, 132)', backgroundColor: 'rgba(255, 99, 132, 0.5)', tension: 0.1,
        }
      ],
    });
  }

  // --- Opsi Chart ---
  const teacherChartOptions = {
    responsive: true,
    maintainAspectRatio: false,
    plugins: {
      legend: { position: 'top' },
      title: { display: true, text: `Grafik Tren Pendidik S1/D4`, font: { size: 16 } },
      tooltip: {
        callbacks: {
          label: function(context) {
            let label = context.dataset.label || '';
            if (label) label += ': ';
            if (context.parsed.y !== null) {
              // Format number, add % sign if in percent mode
              let value = context.parsed.y;
              label += value.toLocaleString('id-ID');
              if (viewMode === 'percent') {
                  label += '%';
              }
            }
            return label;
          }
        }
      }
    },
    scales: {
      y: { beginAtZero: viewMode === 'percent', title: { display: true, text: yAxisLabel, font: {size: 12} } },
      x: { title: { display: true, text: 'Tahun', font: {size: 12} } }
    }
  };


  const schoolChartOptions = {
    responsive: true,
     maintainAspectRatio: false,
    plugins: {
      legend: { position: 'top' },
      title: { display: true, text: `Grafik Jumlah Sekolah (Negeri vs Swasta)`, font: { size: 16 } },
       tooltip: { // Add tooltip to school chart
            callbacks: {
                label: function(context) {
                    let label = context.dataset.label || '';
                    if (label) {
                        label += ': ';
                    }
                    if (context.parsed.y !== null) {
                        label += context.parsed.y.toLocaleString('id-ID');
                    }
                    return label;
                }
            }
        }
    },
    scales: {
      y: { beginAtZero: true, title: { display: true, text: 'Jumlah Sekolah', font: {size: 12} } },
      x: { title: { display: true, text: 'Tahun', font: {size: 12} } }
    }
  };


  // --- TAMPILAN (RENDER) ---
  if (initialLoad) {
    return <div style={{ padding: '20px', textAlign: 'center' }}>Memuat data awal... 🚀</div>;
  }

  return (
    <div className="dashboard-container">
      <h2 className="dashboard-title">
        Dashboard Pertumbuhan Pendidik Jenjang {selectedJenjang === 'Semua Jenjang' ? 'Semua' : selectedJenjang}
        <br />
        Dinas Pendidikan Tanah Bumbu
      </h2>

      {/* Kontainer Filter */}
      <div className="filter-container">
        {/* Filter Wilayah */}
        <div className="filter-group">
          <label htmlFor="kecamatan-select" className="filter-label"> Wilayah: </label>
          <select id="kecamatan-select" value={selectedKecamatan} onChange={(e) => setSelectedKecamatan(e.target.value)} className="filter-select">
            {kecamatanList.map(kec => (<option key={kec} value={kec}>{kec}</option>))}
          </select>
        </div>

         {/* Filter Jenjang */}
         <div className="filter-group">
          <label htmlFor="jenjang-select" className="filter-label"> Jenjang: </label>
          <select id="jenjang-select" value={selectedJenjang} onChange={(e) => setSelectedJenjang(e.target.value)} className="filter-select">
            {jenjangOptions.map(jenjang => (<option key={jenjang} value={jenjang}>{jenjang}</option>))}
          </select>
        </div>

        {/* Filter Jenis PTK */}
         <div className="filter-group">
          <label htmlFor="ptk-select" className="filter-label"> Jenis PTK: </label>
          <select id="ptk-select" value={selectedJenisPtk} onChange={(e) => setSelectedJenisPtk(e.target.value)} className="filter-select">
            {jenisPtkOptions.map(ptk => (<option key={ptk} value={ptk}>{ptk}</option>))}
          </select>
        </div>

        {/* Filter Periode KPI */}
        <div className="filter-group">
          <label htmlFor="year-select" className="filter-label"> Periode KPI: </label>
          <select id="year-select" value={selectedYear} onChange={(e) => setSelectedYear(e.target.value)} className="filter-select">
            {yearList.map(year => (<option key={year} value={year}>{year.toString()}</option>))}
          </select>
        </div>

        {/* Filter Status Sekolah */}
        <div className="status-filter-group">
           <label className="filter-label"> Status Sekolah: </label>
           <div className="status-filter-options">
             {['Semua', 'Negeri', 'Swasta'].map(status => ( <label key={status}> <input type="radio" name="statusFilter" value={status} checked={selectedStatus === status} onChange={(e) => setSelectedStatus(e.target.value)} /> {status} </label> ))}
           </div>
        </div>

        {/* Toggle Grafik Pendidik */}
        <div className="filter-group">
          <label className="filter-label"> Grafik Pendidik: </label>
          <div>
            <button className={viewMode === 'total' ? 'toggle-button toggle-button-active' : 'toggle-button'} onClick={() => setViewMode('total')}> Total </button>
            <button className={viewMode === 'percent' ? 'toggle-button toggle-button-active' : 'toggle-button'} onClick={() => setViewMode('percent')}> Pertumbuhan (%) </button>
          </div>
        </div>
      </div>


      {/* Wrapper Konten Utama */}
      <div className="content-wrapper">

        {/* Kolom Kiri: Kartu KPI */}
        <div className="kpi-section">
          {/* KPI Pendidik */}
          {kpiTeacherData ? (
             <div className="kpi-container">
              {/* Card 1 */}
              <div className="kpi-card"> <span className="kpi-label">Total S1/D4 ({kpiTeacherData.labelTahunIni})</span> <span className="kpi-value" style={{color: '#007bff'}}> {kpiTeacherData.s1_ini.toLocaleString('id-ID')} </span> </div>
              {/* Card 2 */}
              <div className="kpi-card"> <span className="kpi-label">Total Non-S1 ({kpiTeacherData.labelTahunIni})</span> <span className="kpi-value" style={{color: '#007bff'}}> {kpiTeacherData.non_s1_ini.toLocaleString('id-ID')} </span> </div>
              {/* Card 3 */}
              <div className="kpi-card"> <span className="kpi-label">Total Pendidik ({kpiTeacherData.labelTahunIni})</span> <span className="kpi-value" style={{color: '#007bff', fontWeight: '900'}}> {kpiTeacherData.total_ini.toLocaleString('id-ID')} </span> </div>
              {/* Card 4 */}
              <div className="kpi-card"> <span className="kpi-label">Total S1/D4 ({kpiTeacherData.labelTahunLalu})</span> <span className="kpi-value"> {kpiTeacherData.s1_lalu.toLocaleString('id-ID')} </span> </div>
              {/* Card 5 */}
              <div className="kpi-card"> <span className="kpi-label">Total Non-S1 ({kpiTeacherData.labelTahunLalu})</span> <span className="kpi-value"> {kpiTeacherData.non_s1_lalu.toLocaleString('id-ID')} </span> </div>
              {/* Card 6 */}
              <div className="kpi-card"> <span className="kpi-label">Total Pendidik ({kpiTeacherData.labelTahunLalu})</span> <span className="kpi-value"> {kpiTeacherData.total_lalu.toLocaleString('id-ID')} </span> </div>
              {/* Card 7 */}
              <div className="kpi-card"> <span className="kpi-label">Kenaikan Absolut S1 (vs {kpiTeacherData.labelTahunLalu})</span> <span className="kpi-value" style={{color: kpiTeacherData.absolut >= 0 ? '#28a745' : '#dc3545'}}> {kpiTeacherData.absolut >= 0 ? '+' : ''}{kpiTeacherData.absolut.toLocaleString('id-ID')} </span> </div>
              {/* Card 8 */}
              <div className="kpi-card"> <span className="kpi-label">Kenaikan Persen S1 (vs {kpiTeacherData.labelTahunLalu})</span> <span className="kpi-value" style={{color: kpiTeacherData.persen >= 0 ? '#28a745' : '#dc3545'}}> {kpiTeacherData.persen >= 0 ? '+' : ''}{kpiTeacherData.persen}% </span> </div>
               {/* Card 9 - Rasio Kenaikan S1 thd TOTAL PENDIDIK TAHUN INI */}
              <div className="kpi-card"> <span className="kpi-label">Rasio Kenaikan S1 (thd Total {kpiTeacherData.labelTahunIni})</span> <span className="kpi-value" style={{color: kpiTeacherData.rasioKenaikan >= 0 ? '#17a2b8' : '#dc3545'}}> {kpiTeacherData.rasioKenaikan >= 0 ? '+' : ''}{kpiTeacherData.rasioKenaikan}% </span> </div>
             </div>
          ) : !loading && ( <div className="kpi-container" style={{ gridTemplateColumns: '1fr'}}><div className="kpi-card" style={{textAlign: 'center'}}>Data KPI Pendidik tidak tersedia.</div></div>)}

          {/* KPI SEKOLAH */}
          {kpiSchoolData ? (
            <div className="kpi-container" style={{marginTop: '20px'}}>
              <div className="kpi-card"> <span className="kpi-label">Total Sekolah ({kpiSchoolData.labelTahunIni})</span> <span className="kpi-value" style={{color: '#333'}}> {kpiSchoolData.total_ini.toLocaleString('id-ID')} </span> </div>
              <div className="kpi-card"> <span className="kpi-label">Total Sekolah ({kpiSchoolData.labelTahunLalu})</span> <span className="kpi-value" style={{color: '#333'}}> {kpiSchoolData.total_lalu.toLocaleString('id-ID')} </span> </div>
              <div className="kpi-card"> <span className="kpi-label">Pertumbuhan Sekolah (vs {kpiSchoolData.labelTahunLalu})</span> <span className="kpi-value" style={{color: kpiSchoolData.absolut >= 0 ? '#28a745' : '#dc3545'}}> {kpiSchoolData.absolut >= 0 ? '+' : ''}{kpiSchoolData.absolut} </span> </div>
            </div>
           ) : !loading && ( <div className="kpi-container" style={{marginTop: '20px', gridTemplateColumns: '1fr'}}><div className="kpi-card" style={{textAlign: 'center'}}>Data KPI Sekolah tidak tersedia.</div></div>)}

           {loading && <div style={{ padding: '20px', textAlign: 'center', marginTop: '20px' }}> Memuat KPI... </div>}
        </div>

        {/* Kolom Kanan: Grafik */}
        <div className="chart-section" style={{display: 'flex', flexDirection: 'column', gap: '20px', minHeight: '600px'}}>
           {loading && <div style={{ padding: '20px', textAlign: 'center' }}> Memuat Grafik... </div>}
           {!loading && (
               <>
                 {/* Grafik Pendidik */}
                 <div style={{position: 'relative', height:'50%'}}>
                    {teacherChartData.labels?.length > 0 ? ( <Line options={teacherChartOptions} data={teacherChartData} />)
                    : ( <div style={{ padding: '20px', textAlign: 'center' }}>Data grafik pendidik tidak ditemukan.</div> )}
                 </div>
                 {/* Grafik Sekolah */}
                 <div style={{position: 'relative', height:'50%'}}>
                    {schoolChartData.labels?.length > 0 ? ( <Line options={schoolChartOptions} data={schoolChartData} /> )
                    : ( <div style={{ padding: '20px', textAlign: 'center' }}>Data grafik sekolah tidak ditemukan.</div> )}
                 </div>
               </>
           )}
        </div>
      </div>
    </div>
  );
}

export default DashboardPertumbuhan;