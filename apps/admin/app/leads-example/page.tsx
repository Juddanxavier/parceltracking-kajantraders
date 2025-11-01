/** @format */

'use client';

import { useState, useEffect } from 'react';
import { LeadsTable } from '../../components/leads-table';

// Mock data for demonstration
const mockLeads = [
  {
    id: '1',
    name: 'John Doe',
    email: 'john@example.com',
    phone: '+1234567890',
    status: 'new',
    createdAt: new Date('2024-01-15'),
  },
  {
    id: '2',
    name: 'Jane Smith',
    email: 'jane@example.com',
    phone: '+1987654321',
    status: 'contacted',
    createdAt: new Date('2024-01-16'),
  },
  {
    id: '3',
    name: 'Bob Johnson',
    email: 'bob@example.com',
    status: 'qualified',
    createdAt: new Date('2024-01-17'),
  },
];

export default function LeadsExamplePage() {
  const [leads, setLeads] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    // Simulate API call
    setTimeout(() => {
      setLeads(mockLeads);
      setLoading(false);
    }, 1000);
  }, []);

  const handleLeadClick = (lead: any) => {
    console.log('Selected lead:', lead);
    // Navigate to lead detail or open modal
  };

  return (
    <div className='container mx-auto py-10'>
      <div className='mb-8'>
        <h1 className='text-3xl font-bold'>Leads</h1>
        <p className='text-muted-foreground'>
          Manage your leads with the data table component
        </p>
      </div>

      <LeadsTable
        leads={leads}
        loading={loading}
        onLeadClick={handleLeadClick}
      />
    </div>
  );
}
