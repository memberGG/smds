import React from 'react';
import { Marker, Popup } from 'react-leaflet';
import L from 'leaflet';
import type { Staff } from '../../types';

interface StaffMarkersProps {
  staff: Staff[];
}

// Create staff icon
const createStaffIcon = (status: string) => {
  const colors: { [key: string]: string } = {
    available: '#4caf50',
    busy: '#ff9800',
    offline: '#9e9e9e',
  };

  return L.divIcon({
    html: `
      <div style="
        background-color: ${colors[status] || colors.offline};
        width: 32px;
        height: 32px;
        border-radius: 50%;
        display: flex;
        align-items: center;
        justify-content: center;
        border: 3px solid white;
        box-shadow: 0 2px 8px rgba(0,0,0,0.3);
        font-size: 18px;
        color: white;
        font-weight: bold;
      ">
        S
      </div>
    `,
    className: 'custom-staff-icon',
    iconSize: [32, 32],
    iconAnchor: [16, 16],
    popupAnchor: [0, -16],
  });
};

const StaffMarkers: React.FC<StaffMarkersProps> = ({ staff }) => {
  return (
    <>
      {staff.map((staffMember) => {
        if (!staffMember.current_location) return null;

        return (
          <Marker
            key={staffMember.id}
            position={[
              staffMember.current_location.lat,
              staffMember.current_location.lng,
            ]}
            icon={createStaffIcon(staffMember.status)}
          >
            <Popup>
              <div>
                <h3>{staffMember.name}</h3>
                <p><strong>Employee ID:</strong> {staffMember.employee_id}</p>
                <p><strong>Status:</strong> 
                  <span style={{
                    color: staffMember.status === 'available' ? '#4caf50' :
                           staffMember.status === 'busy' ? '#ff9800' : '#9e9e9e',
                    fontWeight: 'bold',
                    marginLeft: '5px'
                  }}>
                    {staffMember.status === 'available' ? 'Available' :
                     staffMember.status === 'busy' ? 'Busy' : 'Offline'}
                  </span>
                </p>
                {staffMember.phone && <p><strong>Phone:</strong> {staffMember.phone}</p>}
              </div>
            </Popup>
          </Marker>
        );
      })}
    </>
  );
};

export default StaffMarkers;
