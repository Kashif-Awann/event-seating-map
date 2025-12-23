import React, { useState, useEffect, useCallback, useMemo, useRef } from 'react';
import { Camera, ZoomIn, ZoomOut, RotateCcw, Sun, Moon, MapPin, DollarSign, Users, X, AlertCircle } from 'lucide-react';

// Types
interface Seat {
  id: string;
  col: number;
  x: number;
  y: number;
  priceTier: number;
  status: 'available' | 'reserved' | 'sold' | 'held';
}

interface Row {
  index: number;
  seats: Seat[];
}

interface Section {
  id: string;
  label: string;
  transform: {
    x: number;
    y: number;
    scale: number;
  };
  rows: Row[];
}

interface VenueData {
  venueId: string;
  name: string;
  map: {
    width: number;
    height: number;
  };
  sections: Section[];
}

// Add CSS animation
const style = document.createElement('style');
style.textContent = `
  @keyframes slide-in {
    from {
      transform: translateX(100%);
      opacity: 0;
    }
    to {
      transform: translateX(0);
      opacity: 1;
    }
  }
  .animate-slide-in {
    animation: slide-in 0.3s ease-out;
  }
`;
document.head.appendChild(style);

// Sample venue data with more seats for testing
// const SAMPLE_VENUE: VenueData = {
//   venueId: "arena-01",
//   name: "Metropolis Arena",
//   map: { width: 1024, height: 768 },
//   sections: [
//     {
//       id: "A",
//       label: "Lower Bowl A",
//       transform: { x: 0, y: 0, scale: 1 },
//       rows: Array.from({ length: 15 }, (_, rowIdx) => ({
//         index: rowIdx + 1,
//         seats: Array.from({ length: 20 }, (_, seatIdx) => ({
//           id: `A-${rowIdx + 1}-${String(seatIdx + 1).padStart(2, '0')}`,
//           col: seatIdx + 1,
//           x: 50 + seatIdx * 35,
//           y: 40 + rowIdx * 40,
//           priceTier: rowIdx < 5 ? 1 : rowIdx < 10 ? 2 : 3,
//           status: Math.random() > 0.7 ? (Math.random() > 0.5 ? 'reserved' : 'sold') : 'available'
//         }))
//       }))
//     },
//     {
//       id: "B",
//       label: "Lower Bowl B",
//       transform: { x: 0, y: 0, scale: 1 },
//       rows: Array.from({ length: 15 }, (_, rowIdx) => ({
//         index: rowIdx + 1,
//         seats: Array.from({ length: 20 }, (_, seatIdx) => ({
//           id: `B-${rowIdx + 1}-${String(seatIdx + 1).padStart(2, '0')}`,
//           col: seatIdx + 1,
//           x: 50 + seatIdx * 35,
//           y: 640 + rowIdx * 40,
//           priceTier: rowIdx < 5 ? 1 : rowIdx < 10 ? 2 : 3,
//           status: Math.random() > 0.7 ? (Math.random() > 0.5 ? 'reserved' : 'sold') : 'available'
//         }))
//       }))
//     }
//   ]
// };

const PRICE_TIERS = {
  1: { price: 150, label: 'Premium' },
  2: { price: 100, label: 'Standard' },
  3: { price: 75, label: 'Economy' }
};

const MAX_SELECTIONS = 8;

export default function SeatingMapApp() {
  const [venue, setVenue] = useState<VenueData | null>(null);
  const [selectedSeats, setSelectedSeats] = useState<string[]>([]);
  const [focusedSeat, setFocusedSeat] = useState<Seat | null>(null);
  const [hoveredSeat, setHoveredSeat] = useState<Seat | null>(null);
  const [darkMode, setDarkMode] = useState(false);
  const [heatMapMode, setHeatMapMode] = useState(false);
  const [zoom, setZoom] = useState(1);
  const [pan, setPan] = useState({ x: 0, y: 0 });
  const [isPanning, setIsPanning] = useState(false);
  const [panStart, setPanStart] = useState({ x: 0, y: 0 });
  const [toast, setToast] = useState<{ message: string; type: 'info' | 'warning' | 'success' } | null>(null);
  const svgRef = useRef<SVGSVGElement>(null);
  const [isHydrated, setIsHydrated] = useState(false);

  // Load venue data
  // useEffect(() => {
  //   setVenue(SAMPLE_VENUE);
  // }, []);
  useEffect(() => {
    const loadVenue = async () => {
      try {
        const res = await fetch('/venue.json');
        const data: VenueData = await res.json();
        setVenue(data);
      } catch (err) {
        console.error('Failed to load venue:', err);
      }
    };

    loadVenue();
  }, []);

  // Load selections from localStorage
  // useEffect(() => {
  //   const saved = localStorage.getItem('selectedSeats');
  //   if (saved) {
  //     try {
  //       setSelectedSeats(JSON.parse(saved));
  //     } catch (e) {
  //       console.error('Failed to load saved selections');
  //     }
  //   }
  // }, []);
  useEffect(() => {
    if (!venue) return;

    const saved = localStorage.getItem('selectedSeats');
    if (saved) {
      try {
        const savedSeats: string[] = JSON.parse(saved);
        const validSeats = savedSeats.filter(id => {
          const seat = venue.sections
            .flatMap(section => section.rows.flatMap(row => row.seats))
            .find(s => s.id === id);
          return seat && seat.status === 'available';
        });
        setSelectedSeats(validSeats);
      } catch (e) {
        console.error('Failed to load saved selections');
      }
    }

    // IMPORTANT
    setIsHydrated(true);
  }, [venue]);

  // Save selections to localStorage
  useEffect(() => {
    if (!isHydrated) return; // STOP overwriting on first load
    localStorage.setItem('selectedSeats', JSON.stringify(selectedSeats));
  }, [selectedSeats, isHydrated]);

  // All seats flattened
  const allSeats = useMemo(() => {
    if (!venue) return [];
    return venue.sections.flatMap(section =>
      section.rows.flatMap(row => 
        row.seats.map(seat => ({ ...seat, section: section.id, row: row.index }))
      )
    );
  }, [venue]);

  // Show toast notification
  const showToast = useCallback((message: string, type: 'info' | 'warning' | 'success' = 'info') => {
    setToast({ message, type });
    setTimeout(() => setToast(null), 3000);
  }, []);

  const handleSeatClick = useCallback((seat: Seat) => {
    if (seat.status !== 'available') {
      showToast(`This seat is ${seat.status}`, 'warning');
      return;
    }

    setSelectedSeats(prev => {
      if (prev.includes(seat.id)) {
        showToast('Seat removed from selection', 'info');
        return prev.filter(id => id !== seat.id);
      }
      if (prev.length >= MAX_SELECTIONS) {
        showToast(`Maximum ${MAX_SELECTIONS} seats can be selected!`, 'warning');
        return prev;
      }
      showToast('Seat added to selection', 'success');
      return [...prev, seat.id];
    });
    setFocusedSeat(seat);
  }, [showToast]);

  const handleKeyDown = useCallback((e: React.KeyboardEvent, seat: Seat) => {
    if (e.key === 'Enter' || e.key === ' ') {
      e.preventDefault();
      handleSeatClick(seat);
    }
  }, [handleSeatClick]);

  const subtotal = useMemo(() => {
    return selectedSeats.reduce((sum, seatId) => {
      const seat = allSeats.find(s => s.id === seatId);
      if (seat) {
        return sum + PRICE_TIERS[seat.priceTier as keyof typeof PRICE_TIERS].price;
      }
      return sum;
    }, 0);
  }, [selectedSeats, allSeats]);

  const handleZoomIn = () => setZoom(z => Math.min(z + 0.2, 3));
  const handleZoomOut = () => setZoom(z => Math.max(z - 0.2, 0.5));
  const handleResetView = () => {
    setZoom(1);
    setPan({ x: 0, y: 0 });
  };

  const handleMouseDown = (e: React.MouseEvent) => {
    if (e.button === 0) {
      setIsPanning(true);
      setPanStart({ x: e.clientX - pan.x, y: e.clientY - pan.y });
    }
  };

  const handleMouseMove = (e: React.MouseEvent) => {
    if (isPanning) {
      setPan({
        x: e.clientX - panStart.x,
        y: e.clientY - panStart.y
      });
    }
  };

  const handleMouseUp = () => {
    setIsPanning(false);
  };

  if (!venue) {
    return (
      <div className="flex items-center justify-center h-screen bg-gray-900">
        <div className="text-white text-xl">Loading venue...</div>
      </div>
    );
  }

  const getSeatColor = (seat: Seat) => {
    if (seat.status === 'sold') return darkMode ? '#991b1b' : '#dc2626';
    if (seat.status === 'reserved') return darkMode ? '#a16207' : '#eab308';
    if (seat.status === 'held') return darkMode ? '#7c2d12' : '#ea580c';
    
    if (selectedSeats.includes(seat.id)) {
      return darkMode ? '#059669' : '#10b981';
    }

    if (heatMapMode) {
      const colors = {
        1: darkMode ? '#7c3aed' : '#8b5cf6',
        2: darkMode ? '#2563eb' : '#3b82f6',
        3: darkMode ? '#059669' : '#10b981'
      };
      return colors[seat.priceTier as keyof typeof colors];
    }

    return darkMode ? '#374151' : '#9ca3af';
  };

  return (
    <div className={`min-h-screen ${darkMode ? 'bg-gray-900 text-white' : 'bg-gray-50 text-gray-900'}`}>
      {/* Toast Notification */}
      {toast && (
        <div className="fixed top-4 right-4 z-50 animate-slide-in">
          <div
            className={`flex items-center gap-3 px-4 py-3 rounded-lg shadow-lg ${
              toast.type === 'warning'
                ? darkMode
                  ? 'bg-orange-900 text-orange-100 border border-orange-700'
                  : 'bg-orange-100 text-orange-900 border border-orange-300'
                : toast.type === 'success'
                ? darkMode
                  ? 'bg-green-900 text-green-100 border border-green-700'
                  : 'bg-green-100 text-green-900 border border-green-300'
                : darkMode
                ? 'bg-blue-900 text-blue-100 border border-blue-700'
                : 'bg-blue-100 text-blue-900 border border-blue-300'
            }`}
          >
            <AlertCircle className="w-5 h-5 flex-shrink-0" />
            <span className="font-medium">{toast.message}</span>
            <button
              onClick={() => setToast(null)}
              className="ml-2 hover:opacity-70 transition-opacity"
              aria-label="Close notification"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>
      )}

      {/* Header */}
      <header className={`${darkMode ? 'bg-gray-800 border-gray-700' : 'bg-white border-gray-200'} border-b sticky top-0 z-50 shadow-sm`}>
        <div className="max-w-7xl mx-auto px-4 py-4">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-3">
              <Camera className="w-8 h-8 text-blue-500" />
              <div>
                <h1 className="text-2xl font-bold">{venue.name}</h1>
                <p className={`text-sm ${darkMode ? 'text-gray-400' : 'text-gray-600'}`}>
                  Select up to {MAX_SELECTIONS} seats
                </p>
              </div>
            </div>
            <div className="flex items-center gap-2">
              <button
                onClick={() => setHeatMapMode(!heatMapMode)}
                className={`px-4 py-2 rounded-lg font-medium transition-colors ${
                  heatMapMode
                    ? 'bg-blue-500 text-white'
                    : darkMode
                    ? 'bg-gray-700 text-gray-300 hover:bg-gray-600'
                    : 'bg-gray-200 text-gray-700 hover:bg-gray-300'
                }`}
                aria-label="Toggle price heat map"
              >
                <MapPin className="w-5 h-5" />
              </button>
              <button
                onClick={() => setDarkMode(!darkMode)}
                className={`p-2 rounded-lg transition-colors ${
                  darkMode ? 'bg-gray-700 hover:bg-gray-600' : 'bg-gray-200 hover:bg-gray-300'
                }`}
                aria-label="Toggle dark mode"
              >
                {darkMode ? <Sun className="w-5 h-5" /> : <Moon className="w-5 h-5" />}
              </button>
            </div>
          </div>
        </div>
      </header>

      <div className="flex flex-col lg:flex-row max-w-7xl mx-auto p-4 gap-4">
        {/* Main seating map */}
        <div className="flex-1">
          <div className={`${darkMode ? 'bg-gray-800' : 'bg-white'} rounded-xl shadow-lg overflow-hidden`}>
            {/* Controls */}
            <div className={`flex items-center justify-between px-4 py-3 border-b ${
              darkMode ? 'border-gray-700' : 'border-gray-200'
            }`}>
              <div className="flex items-center gap-2">
                <button
                  onClick={handleZoomIn}
                  className={`p-2 rounded-lg transition-colors ${
                    darkMode ? 'bg-gray-700 hover:bg-gray-600' : 'bg-gray-100 hover:bg-gray-200'
                  }`}
                  aria-label="Zoom in"
                >
                  <ZoomIn className="w-5 h-5" />
                </button>
                <button
                  onClick={handleZoomOut}
                  className={`p-2 rounded-lg transition-colors ${
                    darkMode ? 'bg-gray-700 hover:bg-gray-600' : 'bg-gray-100 hover:bg-gray-200'
                  }`}
                  aria-label="Zoom out"
                >
                  <ZoomOut className="w-5 h-5" />
                </button>
                <button
                  onClick={handleResetView}
                  className={`p-2 rounded-lg transition-colors ${
                    darkMode ? 'bg-gray-700 hover:bg-gray-600' : 'bg-gray-100 hover:bg-gray-200'
                  }`}
                  aria-label="Reset view"
                >
                  <RotateCcw className="w-5 h-5" />
                </button>
                <span className={`ml-2 text-sm ${darkMode ? 'text-gray-400' : 'text-gray-600'}`}>
                  {Math.round(zoom * 100)}%
                </span>
              </div>
              <div className={`text-sm ${darkMode ? 'text-gray-400' : 'text-gray-600'}`}>
                Click and drag to pan
              </div>
            </div>

            {/* SVG Map */}
            <div 
              className={`relative overflow-hidden ${darkMode ? 'bg-gray-900' : 'bg-gray-50'}`}
              style={{ height: '600px', cursor: isPanning ? 'grabbing' : 'grab' }}
              onMouseDown={handleMouseDown}
              onMouseMove={handleMouseMove}
              onMouseUp={handleMouseUp}
              onMouseLeave={handleMouseUp}
            >
              <svg
                ref={svgRef}
                viewBox={`0 0 ${venue.map.width} ${venue.map.height}`}
                className="w-full h-full"
                style={{
                  transform: `translate(${pan.x}px, ${pan.y}px) scale(${zoom})`
                }}
              >
                {/* Stage */}
                {/* <rect
                  x={venue.map.width / 2 - 200}
                  y={20}
                  width={400}
                  height={80}
                  fill={darkMode ? '#1f2937' : '#e5e7eb'}
                  stroke={darkMode ? '#4b5563' : '#9ca3af'}
                  strokeWidth={2}
                  rx={8}
                /> */}
                {/* <text
                  x={venue.map.width / 2}
                  y={70}
                  textAnchor="middle"
                  fill={darkMode ? '#9ca3af' : '#4b5563'}
                  fontSize={24}
                  fontWeight="bold"
                >
                  STAGE
                </text> */}

                {/* Seats */}
                {venue.sections.map(section =>
                  section.rows.map(row =>
                    row.seats.map(seat => (
                      <g key={seat.id}>
                        <circle
                          cx={seat.x}
                          cy={seat.y}
                          r={10}
                          fill={getSeatColor(seat)}
                          stroke={focusedSeat?.id === seat.id ? '#fff' : 'none'}
                          strokeWidth={2}
                          className={`transition-all ${
                            seat.status === 'available'
                              ? 'cursor-pointer hover:opacity-80'
                              : 'cursor-not-allowed opacity-60'
                          }`}
                          onClick={() => handleSeatClick(seat)}
                          onMouseEnter={() => setHoveredSeat(seat)}
                          onMouseLeave={() => setHoveredSeat(null)}
                          onKeyDown={(e) => handleKeyDown(e, seat)}
                          tabIndex={seat.status === 'available' ? 0 : -1}
                          role="button"
                          aria-label={`Seat ${seat.id}, ${seat.status}, ${
                            PRICE_TIERS[seat.priceTier as keyof typeof PRICE_TIERS].label
                          }, ${PRICE_TIERS[seat.priceTier as keyof typeof PRICE_TIERS].price}`}
                          aria-pressed={selectedSeats.includes(seat.id)}
                        />
                      </g>
                    ))
                  )
                )}

                {/* Hover tooltip */}
                {hoveredSeat && !isPanning && (
                  <g>
                    <rect
                      x={hoveredSeat.x + 15}
                      y={hoveredSeat.y - 35}
                      width={160}
                      height={70}
                      fill={darkMode ? '#1f2937' : '#ffffff'}
                      stroke={darkMode ? '#4b5563' : '#e5e7eb'}
                      strokeWidth={2}
                      rx={8}
                      filter="drop-shadow(0 4px 6px rgba(0, 0, 0, 0.1))"
                    />
                    <text
                      x={hoveredSeat.x + 25}
                      y={hoveredSeat.y - 15}
                      fill={darkMode ? '#f3f4f6' : '#111827'}
                      fontSize={14}
                      fontWeight="bold"
                    >
                      {hoveredSeat.id}
                    </text>
                    <text
                      x={hoveredSeat.x + 25}
                      y={hoveredSeat.y + 2}
                      fill={darkMode ? '#9ca3af' : '#6b7280'}
                      fontSize={12}
                    >
                      {PRICE_TIERS[hoveredSeat.priceTier as keyof typeof PRICE_TIERS].label}
                    </text>
                    <text
                      x={hoveredSeat.x + 25}
                      y={hoveredSeat.y + 18}
                      fill={darkMode ? '#60a5fa' : '#3b82f6'}
                      fontSize={13}
                      fontWeight="bold"
                    >
                      ${PRICE_TIERS[hoveredSeat.priceTier as keyof typeof PRICE_TIERS].price}
                    </text>
                  </g>
                )}
              </svg>
            </div>

            {/* Legend */}
            <div className={`px-4 py-3 border-t ${darkMode ? 'border-gray-700' : 'border-gray-200'}`}>
              <div className="flex flex-wrap gap-4 text-sm">
                <div className="flex items-center gap-2">
                  <div className="w-4 h-4 rounded-full" style={{ backgroundColor: darkMode ? '#374151' : '#9ca3af' }}></div>
                  <span>Available</span>
                </div>
                <div className="flex items-center gap-2">
                  <div className="w-4 h-4 rounded-full" style={{ backgroundColor: darkMode ? '#059669' : '#10b981' }}></div>
                  <span>Selected</span>
                </div>
                <div className="flex items-center gap-2">
                  <div className="w-4 h-4 rounded-full" style={{ backgroundColor: darkMode ? '#a16207' : '#eab308' }}></div>
                  <span>Reserved</span>
                </div>
                <div className="flex items-center gap-2">
                  <div className="w-4 h-4 rounded-full" style={{ backgroundColor: darkMode ? '#991b1b' : '#dc2626' }}></div>
                  <span>Sold</span>
                </div>
              </div>
            </div>
          </div>
        </div>

        {/* Sidebar */}
        <div className="lg:w-96">
          <div className={`${darkMode ? 'bg-gray-800' : 'bg-white'} rounded-xl shadow-lg p-6 sticky top-24`}>
            <h2 className="text-xl font-bold mb-4 flex items-center gap-2">
              <Users className="w-6 h-6" />
              Your Selection
            </h2>

            {/* Focused seat details */}
            {focusedSeat && (
              <div className={`mb-6 p-4 rounded-lg ${darkMode ? 'bg-gray-700' : 'bg-blue-50'}`}>
                <h3 className="font-semibold mb-2">Seat Details</h3>
                <div className="space-y-1 text-sm">
                  <p>Seat: {focusedSeat.id}</p>
                  <p>Status: {focusedSeat.status}</p>
                  <p>Price Tier: {PRICE_TIERS[focusedSeat.priceTier as keyof typeof PRICE_TIERS].label}</p>
                  <p className="font-semibold">
                    ${PRICE_TIERS[focusedSeat.priceTier as keyof typeof PRICE_TIERS].price}
                  </p>
                </div>
              </div>
            )}

            {/* Selected seats */}
            <div className="mb-6">
              <p className={`text-sm mb-3 ${darkMode ? 'text-gray-400' : 'text-gray-600'}`}>
                {selectedSeats.length} of {MAX_SELECTIONS} seats selected
              </p>
              <div className="space-y-2 max-h-64 overflow-y-auto">
                {selectedSeats.length === 0 ? (
                  <p className={`text-sm ${darkMode ? 'text-gray-500' : 'text-gray-400'} text-center py-8`}>
                    No seats selected yet
                  </p>
                ) : (
                  selectedSeats.map(seatId => {
                    const seat = allSeats.find(s => s.id === seatId);
                    if (!seat) return null;
                    return (
                      <div
                        key={seatId}
                        className={`flex items-center justify-between p-3 rounded-lg ${
                          darkMode ? 'bg-gray-700' : 'bg-gray-50'
                        }`}
                      >
                        <div>
                          <p className="font-medium">{seatId}</p>
                          <p className={`text-sm ${darkMode ? 'text-gray-400' : 'text-gray-600'}`}>
                            {PRICE_TIERS[seat.priceTier as keyof typeof PRICE_TIERS].label}
                          </p>
                        </div>
                        <div className="text-right">
                          <p className="font-semibold">
                            ${PRICE_TIERS[seat.priceTier as keyof typeof PRICE_TIERS].price}
                          </p>
                          <button
                            onClick={() => setSelectedSeats(prev => prev.filter(id => id !== seatId))}
                            className="text-sm text-red-500 hover:text-red-600"
                          >
                            Remove
                          </button>
                        </div>
                      </div>
                    );
                  })
                )}
              </div>
            </div>

            {/* Subtotal */}
            <div className={`pt-4 border-t ${darkMode ? 'border-gray-700' : 'border-gray-200'}`}>
              <div className="flex items-center justify-between mb-4">
                <span className="text-lg font-semibold flex items-center gap-2">
                  <DollarSign className="w-5 h-5" />
                  Subtotal
                </span>
                <span className="text-2xl font-bold text-blue-500">
                  ${subtotal.toFixed(2)}
                </span>
              </div>
              <button
                disabled={selectedSeats.length === 0}
                className={`w-full py-3 rounded-lg font-semibold transition-colors ${
                  selectedSeats.length === 0
                    ? darkMode
                      ? 'bg-gray-700 text-gray-500 cursor-not-allowed'
                      : 'bg-gray-200 text-gray-400 cursor-not-allowed'
                    : 'bg-blue-500 text-white hover:bg-blue-600'
                }`}
              >
                Proceed to Checkout
              </button>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}