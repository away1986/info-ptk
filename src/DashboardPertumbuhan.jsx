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

// --- Komponen Dashboard Kita ---
function DashboardPertumbuhan() {
  // --- STATE MANAGEMENT ---
  const [loading, setLoading] = useState(true);
  const [allTeacherData, setAllTeacherData] = useState([]); // Data Pendidik Lengkap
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

  // --- STATE BARU: Filter Status Sekolah ---
  const [selectedStatus, setSelectedStatus] = useState('Semua'); // 'Semua', 'Negeri', 'Swasta'

  // --- EFEK 1: Ambil Data ---
  useEffect(() => {
    async function fetchData() {
      setLoading(true);
      const [teacherData, schoolData] = await Promise.all([
        supabase.rpc('get_pertumbuhan_kecamatan'), // Fungsi baru sudah dipanggil
        supabase.rpc('get_pertumbuhan_jumlah_sekolah')
      ]);

      if (teacherData.error) console.error('Error fetching teacher data:', teacherData.error);
      else if (teacherData.data) setAllTeacherData(teacherData.data); // Data baru (ada Negeri/Swasta)

      if (schoolData.error) console.error('Error fetching school data:', schoolData.error);
      else if (schoolData.data) setAllSchoolData(schoolData.data);

      if (teacherData.data && teacherData.data.length > 0) {
        const unikKecamatan = [...new Set(teacherData.data.map(item => item.kecamatan))].sort();
        const finalKecamatanList = ['Semua Kecamatan', ...unikKecamatan.filter(k => k !== 'Semua Kecamatan')];
        setKecamatanList(finalKecamatanList);
        setSelectedKecamatan(finalKecamatanList[0]);
        const unikTahun = [...new Set(teacherData.data.map(item => item.tahun))].sort((a,b) => b-a);
        setYearList(['Semua Tahun', ...unikTahun]);
        // Set default selectedYear ke tahun terbaru jika ada
        if (unikTahun.length > 0) {
           setSelectedYear(unikTahun[0].toString());
        }
      } else {
        // Handle case where no data is returned
        setKecamatanList(['Semua Kecamatan']);
        setSelectedKecamatan('Semua Kecamatan');
        setYearList(['Semua Tahun']);
      }
      setLoading(false);
    }
    fetchData();
  }, []);

  // --- EFEK 2: Update Grafik & KPI ---
  useEffect(() => {
    // Jangan proses jika data belum siap
    if (loading || !selectedKecamatan || allTeacherData.length === 0 || allSchoolData.length === 0) return;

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

  // --- Fungsi Helper Pendidik ---
  function updateTeacherData(filteredData) {
    let dataIni, dataLalu;
    let labelTahunIni, labelTahunLalu;

    const s1Col = selectedStatus === 'Negeri' ? 'total_s1_d4_negeri' :
                  selectedStatus === 'Swasta' ? 'total_s1_d4_swasta' :
                  'total_s1_d4';
    const nonS1Col = selectedStatus === 'Negeri' ? 'total_non_s1_negeri' :
                     selectedStatus === 'Swasta' ? 'total_non_s1_swasta' :
                     'total_non_s1';

    let effectiveSelectedYear = selectedYear;
    if (selectedYear === 'Semua Tahun' && yearList.length > 1) {
        effectiveSelectedYear = yearList[1]; // Use the latest year
    }

    if (selectedYear === 'Semua Tahun') {
      dataIni = filteredData[filteredData.length - 1];
      dataLalu = filteredData[0];
      labelTahunIni = dataIni?.tahun; // Use optional chaining
      labelTahunLalu = dataLalu?.tahun;
    } else {
      const tahunIni = parseInt(effectiveSelectedYear);
      dataIni = filteredData.find(d => d.tahun === tahunIni);
      dataLalu = filteredData.find(d => d.tahun === tahunIni - 1);
      labelTahunIni = tahunIni;
      labelTahunLalu = tahunIni - 1;
    }

    if (dataIni) {
      const s1_ini = dataIni[s1Col] || 0;
      const non_s1_ini = dataIni[nonS1Col] || 0;
      const total_ini = s1_ini + non_s1_ini;

      const s1_lalu = dataLalu ? (dataLalu[s1Col] || 0) : 0;
      const non_s1_lalu = dataLalu ? (dataLalu[nonS1Col] || 0) : 0;
      const total_lalu = s1_lalu + non_s1_lalu;

      const absolut = s1_ini - s1_lalu;
      const persen = (s1_lalu === 0) ? (s1_ini > 0 ? 100.0 : 0.0) : ((absolut / s1_lalu) * 100);
      const rasioKenaikan = (total_ini === 0) ? 0.0 : ((absolut / total_ini) * 100);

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
    let newYAxisLabel = `Jumlah Pendidik${statusLabel}`;
    let newLabel = `Total Pendidik S1/D4${statusLabel} di ${selectedKecamatan}`;


    if (viewMode === 'total') {
      dataPoints = filteredData.map(item => item[s1Col] || 0);
      newYAxisLabel = `Jumlah Pendidik${statusLabel}`;
    } else {
      newYAxisLabel = `Pertumbuhan (%) ${statusLabel}`;
      newLabel = `Pertumbuhan S1/D4 (%) ${statusLabel} di ${selectedKecamatan}`;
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
     if (selectedYear === 'Semua Tahun' && yearList.length > 1) {
        effectiveSelectedYear = yearList[1]; // Use the latest year for KPI when 'Semua Tahun'
    }


    if (selectedYear === 'Semua Tahun') {
      dataIni = filteredData[filteredData.length - 1];
      dataLalu = filteredData[0];
      labelTahunIni = dataIni?.tahun;
      labelTahunLalu = dataLalu?.tahun;
    } else {
      const tahunIni = parseInt(effectiveSelectedYear);
      dataIni = filteredData.find(d => d.tahun === tahunIni);
      dataLalu = filteredData.find(d => d.tahun === tahunIni - 1);
      labelTahunIni = tahunIni;
      labelTahunLalu = tahunIni - 1;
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
    const labels = filteredData.map(item => item.tahun);
    const dataPointsNegeri = filteredData.map(item => item.total_negeri || 0);
    const dataPointsSwasta = filteredData.map(item => item.total_swasta || 0);

    setSchoolChartData({
      labels: labels,
      datasets: [
        {
          label: `Sekolah Negeri (${selectedKecamatan})`, data: dataPointsNegeri,
          borderColor: 'rgb(54, 162, 235)', backgroundColor: 'rgba(54, 162, 235, 0.5)', tension: 0.1,
        },
        {
          label: `Sekolah Swasta (${selectedKecamatan})`, data: dataPointsSwasta,
          borderColor: 'rgb(255, 99, 132)', backgroundColor: 'rgba(255, 99, 132, 0.5)', tension: 0.1,
        }
      ],
    });
  }

  // --- Opsi Chart ---
  const teacherChartOptions = {
    responsive: true,
    maintainAspectRatio: false, // Tambahkan ini agar tinggi bisa diatur
    plugins: {
      legend: { position: 'top' },
      title: { display: true, text: `Grafik Tren Pendidik S1/D4`, font: { size: 16 } }, // Ukuran font
      tooltip: {
        callbacks: {
          label: function(context) {
            let label = context.dataset.label || '';
            if (label) label += ': ';
            if (context.parsed.y !== null) {
              label += context.parsed.y.toLocaleString('id-ID');
              if (viewMode === 'percent') label += '%';
            }
            return label;
          }
        }
      }
    },
    scales: {
      y: { beginAtZero: viewMode === 'percent', title: { display: true, text: yAxisLabel, font: {size: 12} } }, // Ukuran font
      x: { title: { display: true, text: 'Tahun', font: {size: 12} } } // Ukuran font
    }
  };

  const schoolChartOptions = {
    responsive: true,
     maintainAspectRatio: false, // Tambahkan ini
    plugins: {
      legend: { position: 'top' },
      title: { display: true, text: `Grafik Jumlah Sekolah (Negeri vs Swasta)`, font: { size: 16 } },
    },
    scales: {
      y: { beginAtZero: true, title: { display: true, text: 'Jumlah Sekolah', font: {size: 12} } },
      x: { title: { display: true, text: 'Tahun', font: {size: 12} } }
    }
  };


  // --- TAMPILAN (RENDER) ---
  if (loading && allTeacherData.length === 0) { // Hanya tampilkan loading awal
    return <div style={{ padding: '20px', textAlign: 'center' }}>Memuat data dashboard... 🚀</div>;
  }

  return (
    <div className="dashboard-container">
      <h2 className="dashboard-title">
        Dashboard Pertumbuhan Pendidik Jenjang PAUD
        <br />
        Dinas Pendidikan Tanah Bumbu
      </h2>

      {/* Kontainer Filter */}
      <div className="filter-container">
        {/* Filter Wilayah */}
        <div className="filter-group">
          <label htmlFor="kecamatan-select" className="filter-label">
            Pilih Wilayah:
          </label>
          <select id="kecamatan-select" value={selectedKecamatan} onChange={(e) => setSelectedKecamatan(e.target.value)} className="filter-select">
            {kecamatanList.map(kec => (<option key={kec} value={kec}>{kec}</option>))}
          </select>
        </div>

        {/* Filter Periode KPI */}
        <div className="filter-group">
          <label htmlFor="year-select" className="filter-label">
            Pilih Periode KPI:
          </label>
          <select id="year-select" value={selectedYear} onChange={(e) => setSelectedYear(e.target.value)} className="filter-select">
            {yearList.map(year => (<option key={year} value={year}>{year.toString()}</option>))}
          </select>
        </div>

        {/* Filter Status Sekolah */}
        <div className="status-filter-group">
           <label className="filter-label">
             Filter Status Sekolah:
           </label>
           <div className="status-filter-options">
             {['Semua', 'Negeri', 'Swasta'].map(status => (
               <label key={status}>
                 <input
                   type="radio"
                   name="statusFilter"
                   value={status}
                   checked={selectedStatus === status}
                   onChange={(e) => setSelectedStatus(e.target.value)}
                 />
                 {status}
               </label>
             ))}
           </div>
        </div>

        {/* Toggle Grafik Pendidik */}
        <div className="filter-group">
          <label className="filter-label">
            Tampilan Grafik Pendidik:
          </label>
          <div>
            <button className={viewMode === 'total' ? 'toggle-button toggle-button-active' : 'toggle-button'} onClick={() => setViewMode('total')}>
              Total
            </button>
            <button className={viewMode === 'percent' ? 'toggle-button toggle-button-active' : 'toggle-button'} onClick={() => setViewMode('percent')}>
              Pertumbuhan (%)
            </button>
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
              {/* 9 Kartu Pendidik... */}
              <div className="kpi-card">
                <span className="kpi-label">Total S1/D4 ({kpiTeacherData.labelTahunIni})</span>
                <span className="kpi-value" style={{color: '#007bff'}}>
                  {kpiTeacherData.s1_ini.toLocaleString('id-ID')}
                </span>
              </div>
              <div className="kpi-card">
                <span className="kpi-label">Total Non-S1 ({kpiTeacherData.labelTahunIni})</span>
                <span className="kpi-value" style={{color: '#007bff'}}>
                  {kpiTeacherData.non_s1_ini.toLocaleString('id-ID')}
                </span>
              </div>
              <div className="kpi-card">
                <span className="kpi-label">Total Pendidik ({kpiTeacherData.labelTahunIni})</span>
                <span className="kpi-value" style={{color: '#007bff', fontWeight: '900'}}>
                  {kpiTeacherData.total_ini.toLocaleString('id-ID')}
                </span>
              </div>
              <div className="kpi-card">
                <span className="kpi-label">Total S1/D4 ({kpiTeacherData.labelTahunLalu})</span>
                <span className="kpi-value">
                  {kpiTeacherData.s1_lalu.toLocaleString('id-ID')}
                </span>
              </div>
              <div className="kpi-card">
                <span className="kpi-label">Total Non-S1 ({kpiTeacherData.labelTahunLalu})</span>
                <span className="kpi-value">
                  {kpiTeacherData.non_s1_lalu.toLocaleString('id-ID')}
                </span>
              </div>
              <div className="kpi-card">
                <span className="kpi-label">Total Pendidik ({kpiTeacherData.labelTahunLalu})</span>
                <span className="kpi-value">
                  {kpiTeacherData.total_lalu.toLocaleString('id-ID')}
                </span>
              </div>
              <div className="kpi-card">
                <span className="kpi-label">Kenaikan Absolut (vs {kpiTeacherData.labelTahunLalu})</span>
                <span className="kpi-value" style={{color: kpiTeacherData.absolut >= 0 ? '#28a745' : '#dc3545'}}>
                  {kpiTeacherData.absolut >= 0 ? '+' : ''}{kpiTeacherData.absolut.toLocaleString('id-ID')}
                </span>
              </div>
              <div className="kpi-card">
                <span className="kpi-label">Kenaikan Persen (vs {kpiTeacherData.labelTahunLalu})</span>
                <span className="kpi-value" style={{color: kpiTeacherData.persen >= 0 ? '#28a745' : '#dc3545'}}>
                  {kpiTeacherData.persen >= 0 ? '+' : ''}{kpiTeacherData.persen}%
                </span>
              </div>
              <div className="kpi-card">
                <span className="kpi-label">Rasio Kenaikan S1 (thd Total {kpiTeacherData.labelTahunIni})</span>
                <span className="kpi-value" style={{color: kpiTeacherData.rasioKenaikan >= 0 ? '#17a2b8' : '#dc3545'}}>
                  {kpiTeacherData.rasioKenaikan >= 0 ? '+' : ''}{kpiTeacherData.rasioKenaikan}%
                </span>
              </div>
            </div>
          ) : (
            <div className="kpi-container" style={{ gridTemplateColumns: '1fr'}}> {/* Tampilkan pesan jika KPI Pendidik null */}
               <div className="kpi-card" style={{textAlign: 'center'}}>Data KPI Pendidik tidak tersedia.</div>
            </div>
          )}

          {/* KPI SEKOLAH */}
          {kpiSchoolData ? (
            <div className="kpi-container" style={{marginTop: '20px'}}>
              <div className="kpi-card">
                <span className="kpi-label">Total Sekolah ({kpiSchoolData.labelTahunIni})</span>
                <span className="kpi-value" style={{color: '#333'}}>
                  {kpiSchoolData.total_ini.toLocaleString('id-ID')}
                </span>
              </div>
              <div className="kpi-card">
                <span className="kpi-label">Total Sekolah ({kpiSchoolData.labelTahunLalu})</span>
                <span className="kpi-value" style={{color: '#333'}}>
                  {kpiSchoolData.total_lalu.toLocaleString('id-ID')}
                </span>
              </div>
              <div className="kpi-card">
                <span className="kpi-label">Pertumbuhan Sekolah (vs {kpiSchoolData.labelTahunLalu})</span>
                <span className="kpi-value" style={{color: kpiSchoolData.absolut >= 0 ? '#28a745' : '#dc3545'}}>
                  {kpiSchoolData.absolut >= 0 ? '+' : ''}{kpiSchoolData.absolut}
                </span>
              </div>
            </div>
           ) : (
             <div className="kpi-container" style={{marginTop: '20px', gridTemplateColumns: '1fr'}}> {/* Tampilkan pesan jika KPI Sekolah null */}
               <div className="kpi-card" style={{textAlign: 'center'}}>Data KPI Sekolah tidak tersedia.</div>
            </div>
          )}

          {/* Pesan jika loading selesai tapi tidak ada KPI sama sekali */}
           {!kpiTeacherData && !kpiSchoolData && !loading && (
             <div style={{ padding: '20px', textAlign: 'center', marginTop: '20px' }}>
                Tidak ada data KPI yang dapat ditampilkan untuk filter ini.
             </div>
          )}
        </div>

        {/* Kolom Kanan: Grafik */}
        <div className="chart-section" style={{display: 'flex', flexDirection: 'column', gap: '20px', minHeight: '600px'}}> {/* Tambah minHeight */}
          {/* Grafik Pendidik */}
          <div style={{position: 'relative', height:'50%'}}> {/* Bungkus dengan div relatif */}
             {teacherChartData.labels?.length > 0 ? ( // Gunakan optional chaining
                <Line options={teacherChartOptions} data={teacherChartData} />
             ) : ( <div style={{ padding: '20px', textAlign: 'center' }}>Data grafik pendidik tidak ditemukan.</div> )}
          </div>

          {/* Grafik Sekolah */}
          <div style={{position: 'relative', height:'50%'}}> {/* Bungkus dengan div relatif */}
             {schoolChartData.labels?.length > 0 ? ( // Gunakan optional chaining
                <Line options={schoolChartOptions} data={schoolChartData} />
             ) : ( <div style={{ padding: '20px', textAlign: 'center' }}>Data grafik sekolah tidak ditemukan.</div> )}
          </div>
        </div>
      </div>
    </div>
  );
}

export default DashboardPertumbuhan;