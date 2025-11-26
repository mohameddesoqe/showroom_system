/**
 * PDF Service
 * Generates PDF bills and handles printing
 */

const PDFDocument = require('pdfkit');
const fs = require('fs');
const path = require('path');
const { shell } = require('electron');

/**
 * PDFService class
 * Handles PDF generation and printing
 */
class PDFService {
  /**
   * Creates a PDFService instance
   * @param {string} appDataPath - Path to app data directory
   */
  constructor(appDataPath) {
    this.appDataPath = appDataPath;
    this.pdfPath = path.join(appDataPath, 'bills');
    
    // Ensure bills directory exists
    if (!fs.existsSync(this.pdfPath)) {
      fs.mkdirSync(this.pdfPath, { recursive: true });
    }
  }

  /**
   * Generate a bill PDF
   * @param {Object} billData - Bill data with car and buyer information
   * @returns {Promise<string>} Path to generated PDF
   */
  async generateBill(billData) {
    return new Promise((resolve, reject) => {
      try {
        const {
          bill_no,
          buyer_name,
          buyer_contact,
          amount,
          created_at,
          vin,
          make,
          model,
          year,
          employee_name,
          items,
        } = billData;

        // Create PDF filename
        const filename = `${bill_no}.pdf`;
        const filepath = path.join(this.pdfPath, filename);

        // Create PDF document
        const doc = new PDFDocument({
          size: 'A4',
          margin: 50,
        });

        // Pipe to file
        const stream = fs.createWriteStream(filepath);
        doc.pipe(stream);

        // Header
        doc
          .fontSize(24)
          .font('Helvetica-Bold')
          .text('CAR SHOWROOM', { align: 'center' })
          .moveDown(0.5);

        doc
          .fontSize(18)
          .font('Helvetica-Bold')
          .text('SALES INVOICE', { align: 'center' })
          .moveDown(1);

        // Bill info
        doc.fontSize(10).font('Helvetica');
        
        const startY = doc.y;
        doc
          .text(`Bill No: ${bill_no}`, 50, startY)
          .text(`Date: ${new Date(created_at).toLocaleDateString()}`, 350, startY)
          .moveDown(2);

        // Buyer information
        doc
          .fontSize(12)
          .font('Helvetica-Bold')
          .text('Buyer Information:')
          .fontSize(10)
          .font('Helvetica')
          .moveDown(0.5);

        doc
          .text(`Name: ${buyer_name}`)
          .text(`Contact: ${buyer_contact || 'N/A'}`)
          .moveDown(1);

        // Car information
        doc
          .fontSize(12)
          .font('Helvetica-Bold')
          .text('Vehicle Information:')
          .fontSize(10)
          .font('Helvetica')
          .moveDown(0.5);

        doc
          .text(`VIN: ${vin}`)
          .text(`Make: ${make}`)
          .text(`Model: ${model}`)
          .text(`Year: ${year}`)
          .moveDown(1);

        // Items/charges table
        if (items && items.length > 0) {
          doc
            .fontSize(12)
            .font('Helvetica-Bold')
            .text('Itemized Charges:')
            .moveDown(0.5);

          // Table header
          const tableTop = doc.y;
          doc
            .fontSize(10)
            .font('Helvetica-Bold')
            .text('Description', 50, tableTop)
            .text('Amount', 450, tableTop, { align: 'right' });

          doc.moveTo(50, tableTop + 15).lineTo(550, tableTop + 15).stroke();

          // Table rows
          let itemY = tableTop + 25;
          doc.font('Helvetica');
          
          items.forEach((item) => {
            doc
              .text(item.description, 50, itemY)
              .text(`$${parseFloat(item.amount).toFixed(2)}`, 450, itemY, { align: 'right' });
            itemY += 20;
          });

          doc.moveTo(50, itemY).lineTo(550, itemY).stroke();
          doc.y = itemY + 10;
        }

        // Total amount
        doc.moveDown(1);
        doc
          .fontSize(14)
          .font('Helvetica-Bold')
          .text(`Total Amount: $${parseFloat(amount).toFixed(2)}`, { align: 'right' })
          .moveDown(2);

        // Employee info
        if (employee_name) {
          doc
            .fontSize(10)
            .font('Helvetica')
            .text(`Served by: ${employee_name}`, { align: 'left' })
            .moveDown(2);
        }

        // Footer
        doc
          .fontSize(9)
          .font('Helvetica')
          .text('Thank you for your business!', { align: 'center' })
          .moveDown(0.5)
          .text('For inquiries, please contact our showroom.', { align: 'center' });

        // Finalize PDF
        doc.end();

        stream.on('finish', () => {
          console.log(`Bill PDF generated: ${filepath}`);
          resolve(filepath);
        });

        stream.on('error', (error) => {
          console.error('PDF generation error:', error);
          reject(error);
        });
      } catch (error) {
        console.error('Failed to generate bill PDF:', error);
        reject(error);
      }
    });
  }

  /**
   * Print a bill PDF
   * @param {string} pdfPath - Path to PDF file
   * @returns {Promise<void>}
   */
  async printBill(pdfPath) {
    try {
      if (!fs.existsSync(pdfPath)) {
        throw new Error('PDF file not found');
      }

      // Open with default PDF viewer (which has print capability)
      await shell.openPath(pdfPath);
      
      console.log(`Opened bill PDF for printing: ${pdfPath}`);
    } catch (error) {
      console.error('Failed to print bill:', error);
      throw error;
    }
  }

  /**
   * Get bill PDF path
   * @param {string} billNo - Bill number
   * @returns {string} Path to PDF file
   */
  getBillPDFPath(billNo) {
    return path.join(this.pdfPath, `${billNo}.pdf`);
  }

  /**
   * Check if bill PDF exists
   * @param {string} billNo - Bill number
   * @returns {boolean} True if PDF exists
   */
  billPDFExists(billNo) {
    const pdfPath = this.getBillPDFPath(billNo);
    return fs.existsSync(pdfPath);
  }

  /**
   * Delete bill PDF
   * @param {string} billNo - Bill number
   * @returns {boolean} True if deleted
   */
  deleteBillPDF(billNo) {
    try {
      const pdfPath = this.getBillPDFPath(billNo);
      if (fs.existsSync(pdfPath)) {
        fs.unlinkSync(pdfPath);
        return true;
      }
      return false;
    } catch (error) {
      console.error('Failed to delete bill PDF:', error);
      return false;
    }
  }
}

module.exports = PDFService;
