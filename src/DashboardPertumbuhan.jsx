// src/DashboardPertumbuhan.jsx
import React, { useState, useEffect } from 'react';
import { supabase } from './supabaseClient'; // Import koneksi
import {
  Chart as ChartJS,
  CategoryScale,
  LinearScale,
  PointElement,
  LineElement,
  // BarElement, <-- DIHAPUS
  Title,
  Tooltip,
  Legend,
} from 'chart.js';
import { Line } from 'react-chartjs-2'; // <-- Bar DIHAPUS

// DAFTAR CHART (BarElement dihapus)
ChartJS.register(
  CategoryScale,
  LinearScale,
  PointElement,
  LineElement,
  // BarElement, <-- DIHAPUS
  Title,
  Tooltip,
  Legend
);

// --- CSS (Tidak ada perubahan) ---
// (Kita asumsikan App.css Anda sudah memuat semua style)


// --- Komponen Dashboard Kita ---
function DashboardPertumbuhan() {
  // --- STATE MANAGEMENT (Sama) ---
  const [loading, setLoading] = useState(true);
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

  // --- EFEK 1: Ambil Data (Sama) ---
  useEffect(() => {
    async function fetchData() {
      setLoading(true);
      const [teacherData, schoolData] = await Promise.all([
        supabase.rpc('get_pertumbuhan_kecamatan'),
        supabase.rpc('get_pertumbuhan_jumlah_sekolah') // Memanggil fungsi baru (sudah di-upgrade)
      ]);

      if (teacherData.error) {
        console.error('Error fetching teacher data:', teacherData.error);
      } else if (teacherData.data) {
        setAllTeacherData(teacherData.data);
      }

      if (schoolData.error) {
        console.error('Error fetching school data:', schoolData.error);
      } else if (schoolData.data) {
        setAllSchoolData(schoolData.data); // Data baru (Negeri/Swasta)
      }

      if (teacherData.data) {
        const unikKecamatan = [...new Set(teacherData.data.map(item => item.kecamatan))].sort();
        const finalKecamatanList = ['Semua Kecamatan', ...unikKecamatan.filter(k => k !== 'Semua Kecamatan')];
        setKecamatanList(finalKecamatanList);
        setSelectedKecamatan(finalKecamatanList[0]);
        const unikTahun = [...new Set(teacherData.data.map(item => item.tahun))].sort((a,b) => b-a);
        setYearList(['Semua Tahun', ...unikTahun]);
      }
      setLoading(false);
    }
    fetchData();
  }, []);

  // --- EFEK 2: Update Grafik & KPI (Sama) ---
  useEffect(() => {
    if (!selectedKecamatan || allTeacherData.length === 0 || allSchoolData.length === 0) return;

    // 1. Olah Data Pendidik (Sama)
    const filteredTeacherData = allTeacherData
      .filter(item => item.kecamatan === selectedKecamatan)
      .sort((a, b) => a.tahun - b.tahun); 

    if (filteredTeacherData.length === 0) {
      setTeacherChartData({ labels: [], datasets: [] });
      setKpiTeacherData(null);
    } else {
      updateTeacherData(filteredTeacherData);
    }

    // 2. Olah Data Sekolah (Ada Perubahan)
    const filteredSchoolData = allSchoolData
      .filter(item => item.kecamatan === selectedKecamatan)
      .sort((a, b) => a.tahun - b.tahun);

    if (filteredSchoolData.length === 0) {
      setSchoolChartData({ labels: [], datasets: [] });
      setKpiSchoolData(null);
    } else {
      updateSchoolData(filteredSchoolData); // Panggil fungsi yg sudah di-upgrade
    }
  }, [selectedKecamatan, allTeacherData, allSchoolData, viewMode, selectedYear]);

  // --- Fungsi Helper Pendidik (Sama) ---
  function updateTeacherData(filteredData) {
    let dataIni, dataLalu;
    let labelTahunIni, labelTahunLalu;

    if (selectedYear === 'Semua Tahun') {
      dataIni = filteredData[filteredData.length - 1]; 
      dataLalu = filteredData[0];
      labelTahunIni = dataIni.tahun;
      labelTahunLalu = dataLalu.tahun;
    } else {
      const tahunIni = parseInt(selectedYear);
      dataIni = filteredData.find(d => d.tahun === tahunIni);
      dataLalu = filteredData.find(d => d.tahun === tahunIni - 1);
      labelTahunIni = tahunIni;
      labelTahunLalu = tahunIni - 1;
    }

    if (dataIni) {
      const s1_ini = dataIni.total_s1_d4;
      const non_s1_ini = dataIni.total_non_s1;
      const total_ini = s1_ini + non_s1_ini;
      const s1_lalu = dataLalu ? dataLalu.total_s1_d4 : 0;
      const non_s1_lalu = dataLalu ? dataLalu.total_non_s1 : 0;
      const total_lalu = s1_lalu + non_s1_lalu;
      const absolut = s1_ini - s1_lalu;
      const persen = (s1_lalu === 0) ? (s1_ini > 0 ? 100.0 : 0.0) : ((absolut / s1_lalu) * 100);
      const rasioKenaikan = (total_ini === 0) ? 0.0 : ((absolut / total_ini) * 100);

      setKpiTeacherData({
        labelTahunIni: labelTahunIni, s1_ini, non_s1_ini, total_ini,
        labelTahunLalu: labelTahunLalu, s1_lalu, non_s1_lalu, total_lalu,
        absolut, persen: persen.toFixed(1), rasioKenaikan: rasioKenaikan.toFixed(1)
      });
    } else {
      setKpiTeacherData(null);
    }

    const labels = filteredData.map(item => item.tahun);
    let dataPoints = [];
    let newYAxisLabel = 'Jumlah Pendidik';
    let newLabel = `Total Pendidik S1/D4 di ${selectedKecamatan}`;

    if (viewMode === 'total') {
      dataPoints = filteredData.map(item => item.total_s1_d4);
      newYAxisLabel = 'Jumlah Pendidik';
    } else {
      newYAxisLabel = 'Pertumbuhan (%)';
      newLabel = `Pertumbuhan Pendidik S1/D4 (%) di ${selectedKecamatan}`;
      const baseValue = filteredData[0].total_s1_d4;
      dataPoints = filteredData.map(item => {
        if (baseValue === 0) return item.total_s1_d4 > 0 ? 100.0 : 0.0;
        const growth = ((item.total_s1_d4 - baseValue) / baseValue) * 100;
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

  // --- FUNGSI HELPER SEKOLAH (DIROMBAK) ---
  function updateSchoolData(filteredData) {
    let dataIni, dataLalu;
    let labelTahunIni, labelTahunLalu;

    if (selectedYear === 'Semua Tahun') {
      dataIni = filteredData[filteredData.length - 1]; 
      dataLalu = filteredData[0];
      labelTahunIni = dataIni.tahun;
      labelTahunLalu = dataLalu.tahun;
    } else {
      const tahunIni = parseInt(selectedYear);
      dataIni = filteredData.find(d => d.tahun === tahunIni);
      dataLalu = filteredData.find(d => d.tahun === tahunIni - 1);
      labelTahunIni = tahunIni;
      labelTahunLalu = tahunIni - 1;
    }

    // --- LOGIKA KPI BARU (Total = Negeri + Swasta) ---
    if (dataIni) {
      // Data tahun ini (N)
      const total_ini_negeri = dataIni.total_negeri || 0;
      const total_ini_swasta = dataIni.total_swasta || 0;
      const total_ini = total_ini_negeri + total_ini_swasta;

      // Data tahun lalu (N-1)
      const total_lalu_negeri = dataLalu ? (dataLalu.total_negeri || 0) : 0;
      const total_lalu_swasta = dataLalu ? (dataLalu.total_swasta || 0) : 0;
      const total_lalu = total_lalu_negeri + total_lalu_swasta;
      
      const absolut = total_ini - total_lalu;

      setKpiSchoolData({
        labelTahunIni, total_ini,
        labelTahunLalu, total_lalu,
        absolut
      });
    } else {
      setKpiSchoolData(null);
    }

    // --- LOGIKA GRAFIK BARU (2 Garis) ---
    const labels = filteredData.map(item => item.tahun);
    const dataPointsNegeri = filteredData.map(item => item.total_negeri);
    const dataPointsSwasta = filteredData.map(item => item.total_swasta);
    
    setSchoolChartData({
      labels: labels,
      datasets: [
        {
          label: `Sekolah Negeri (${selectedKecamatan})`,
          data: dataPointsNegeri,
          borderColor: 'rgb(54, 162, 235)', // Biru
          backgroundColor: 'rgba(54, 162, 235, 0.5)',
          tension: 0.1,
        },
        {
          label: `Sekolah Swasta (${selectedKecamatan})`,
          data: dataPointsSwasta,
          borderColor: 'rgb(255, 99, 132)', // Merah
          backgroundColor: 'rgba(255, 99, 132, 0.5)',
          tension: 0.1,
        }
      ],
    });
  }

  // --- Opsi Chart Pendidik (Sama) ---
  const teacherChartOptions = {
    responsive: true,
    plugins: {
      legend: { position: 'top' },
      title: { display: true, text: `Grafik Tren Pendidik S1/D4`, font: { size: 18 } },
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
      y: { beginAtZero: viewMode === 'percent', title: { display: true, text: yAxisLabel } },
      x: { title: { display: true, text: 'Tahun' } }
    }
  };

  // --- OPSI CHART SEKOLAH (DIUBAH ke Opsi Grafik Garis) ---
  const schoolChartOptions = {
    responsive: true,
    plugins: {
      legend: { position: 'top' },
      title: { display: true, text: `Grafik Jumlah Sekolah (Negeri vs Swasta)`, font: { size: 18 } },
    },
    scales: {
      y: { beginAtZero: true, title: { display: true, text: 'Jumlah Sekolah' } },
      x: { title: { display: true, text: 'Tahun' } }
    }
  };

  // --- TAMPILAN (RENDER) ---
  if (loading) {
    return <div style={{ padding: '20px' }}>Memuat data dashboard... 🚀</div>;
  }

  return (
    <div className="dashboard-container"> 
      <h2 className="dashboard-title">
        Dashboard Pertumbuhan Pendidik Jenjang PAUD
        <br />
        Dinas Pendidikan Tanah Bumbu
      </h2>
      
      {/* Kontainer Filter (Sama) */}
      <div className="filter-container"> 
        <div className="filter-group"> 
          <label htmlFor="kecamatan-select" className="filter-label"> 
            Pilih Wilayah:
          </label>
          <select id="kecamatan-select" value={selectedKecamatan} onChange={(e) => setSelectedKecamatan(e.target.value)} className="filter-select">
            {kecamatanList.map(kec => (<option key={kec} value={kec}>{kec}</option>))}
          </select>
        </div>
        <div className="filter-group"> 
          <label htmlFor="year-select" className="filter-label"> 
            Pilih Periode KPI:
          </label>
          <select id="year-select" value={selectedYear} onChange={(e) => setSelectedYear(e.target.value)} className="filter-select">
            {yearList.map(year => (<option key={year} value={year}>{year.toString()}</option>))}
          </select>
        </div>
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

      
      {/* Wrapper Konten Utama (Sama) */}
      <div className="content-wrapper"> 
      
        {/* Kolom Kiri: Kartu KPI (Sama) */}
        <div className="kpi-section"> 
          {kpiTeacherData && (
            <div className="kpi-container"> 
              {/* 9 Kartu Pendidik... (Tidak berubah) */}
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
          )}
          
          {/* KPI SEKOLAH (Sama) */}
          {kpiSchoolData && (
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
          )}

          {!kpiTeacherData && !kpiSchoolData && !loading && (
             <div style={{ padding: '20px', textAlign: 'center' }}>
                Data KPI tidak ditemukan.
             </div>
          )}
        </div>

        {/* Kolom Kanan: Grafik */}
        <div className="chart-section" style={{display: 'flex', flexDirection: 'column', gap: '20px'}}>
          
          {/* Grafik Pendidik */}
          {teacherChartData.labels.length > 0 ? (
            <Line options={teacherChartOptions} data={teacherChartData} />
          ) : (
            <div style={{ padding: '20px', textAlign: 'center' }}>
              Data grafik pendidik tidak ditemukan.
            </div>
          )}

          {/* --- GRAFIK SEKOLAH (DIUBAH KE LINE) --- */}
          {schoolChartData.labels.length > 0 ? (
            <Line options={schoolChartOptions} data={schoolChartData} />
          ) : (
            <div style={{ padding: '20px', textAlign: 'center' }}>
              Data grafik sekolah tidak ditemukan.
            </div>
          )}

        </div>
      </div>
    </div>
  );
}

export default DashboardPertumbuhan;