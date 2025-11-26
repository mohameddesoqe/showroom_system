/**
 * Bills Management Page
 * @module renderer/pages/admin/BillsPage
 */

import { useState, useEffect } from 'react';

function BillsPage() {
  const [bills, setBills] = useState([]);

  useEffect(() => {
    loadBills();
  }, []);

  const loadBills = async () => {
    try {
      const result = await window.electronAPI.getBills();
      if (result.success) {
        setBills(result.data);
      }
    } catch (error) {
      console.error('Failed to load bills:', error);
    }
  };

  const handleGeneratePDF = async (billId) => {
    try {
      const result = await window.electronAPI.generatePDF({ billId });
      if (result.success) {
        alert('PDF generated successfully!');
      }
    } catch (error) {
      alert('Failed to generate PDF: ' + error.message);
    }
  };

  return (
    <div>
      <h1>Bills</h1>

      <div className="card">
        <h3>All Bills ({bills.length})</h3>
        <table className="table">
          <thead>
            <tr>
              <th>Bill No</th>
              <th>Vehicle</th>
              <th>Employee</th>
              <th>Amount</th>
              <th>Date</th>
              <th>Actions</th>
            </tr>
          </thead>
          <tbody>
            {bills.map((bill) => (
              <tr key={bill.id}>
                <td>{bill.bill_no}</td>
                <td>
                  {bill.make} {bill.model} {bill.year}
                </td>
                <td>{bill.employee_name || 'N/A'}</td>
                <td>${bill.amount.toFixed(2)}</td>
                <td>{new Date(bill.created_at).toLocaleDateString()}</td>
                <td>
                  <button className="btn btn-primary" onClick={() => handleGeneratePDF(bill.id)}>
                    Generate PDF
                  </button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}

export default BillsPage;

