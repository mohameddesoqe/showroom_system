/**
 * Bill Repository
 * Manages bill CRUD operations
 */

const BaseRepository = require('./BaseRepository');

/**
 * BillRepository class
 * Handles bill management and generation
 */
class BillRepository extends BaseRepository {
  /**
   * Creates a BillRepository instance
   * @param {Object} db - SQLite database instance
   * @param {Object} changeLogRepository - ChangeLogRepository instance
   */
  constructor(db, changeLogRepository) {
    super(db, 'bills', changeLogRepository);
  }

  /**
   * Create a new bill
   * @param {Object} billData - Bill data
   * @returns {Object} Created bill
   * @throws {Error} If validation fails
   */
  createBill(billData) {
    // Validate required fields
    if (!billData.car_id || !billData.buyer_name || !billData.amount) {
      throw new Error('Car ID, buyer name, and amount are required');
    }

    // Validate car exists and is available
    const car = this.db.prepare('SELECT * FROM cars WHERE id = ?').get(billData.car_id);
    if (!car) {
      throw new Error('Car not found');
    }
    if (car.status === 'sold') {
      throw new Error('Car is already sold');
    }

    // Generate bill number
    const billNo = this.generateBillNumber();

    // Validate amount
    const amount = parseFloat(billData.amount);
    if (isNaN(amount) || amount <= 0) {
      throw new Error('Invalid amount');
    }

    // Serialize items
    const items = billData.items ? JSON.stringify(billData.items) : null;

    // Create bill in a transaction
    const createBillTransaction = this.db.transaction(() => {
      // Create the bill
      const bill = this.create(
        {
          bill_no: billNo,
          car_id: billData.car_id,
          buyer_name: billData.buyer_name,
          buyer_contact: billData.buyer_contact || null,
          employee_id: billData.employee_id || null,
          amount: amount,
          items: items,
        },
        true
      );

      // Update car status to sold
      const updateStmt = this.db.prepare(`
        UPDATE cars
        SET status = 'sold', updated_at = datetime('now')
        WHERE id = ?
      `);
      updateStmt.run(billData.car_id);

      // Log car status change
      if (this.changeLogRepository) {
        const updatedCar = this.db.prepare('SELECT * FROM cars WHERE id = ?').get(billData.car_id);
        this.changeLogRepository.logChange('cars', billData.car_id, 'update', updatedCar);
      }

      return bill;
    });

    const created = createBillTransaction();
    return this.deserializeBill(created);
  }

  /**
   * Generate a unique bill number
   * @returns {string} Bill number (format: BILL-YYYYMMDD-XXXX)
   */
  generateBillNumber() {
    const date = new Date();
    const dateStr = date.toISOString().slice(0, 10).replace(/-/g, '');

    // Get today's bill count
    const stmt = this.db.prepare(`
      SELECT COUNT(*) as count FROM bills
      WHERE bill_no LIKE ?
    `);
    const result = stmt.get(`BILL-${dateStr}-%`);
    const sequence = (result.count + 1).toString().padStart(4, '0');

    return `BILL-${dateStr}-${sequence}`;
  }

  /**
   * Get bill by ID with deserialized items
   * @param {number} id - Bill ID
   * @returns {Object|null} Bill object or null
   */
  getBillById(id) {
    const bill = this.findById(id);
    return bill ? this.deserializeBill(bill) : null;
  }

  /**
   * Get bill by bill number
   * @param {string} billNo - Bill number
   * @returns {Object|null} Bill object or null
   */
  getBillByNumber(billNo) {
    const bill = this.findOne({ bill_no: billNo });
    return bill ? this.deserializeBill(bill) : null;
  }

  /**
   * Get all bills with deserialized items
   * @returns {Array<Object>} Array of bills
   */
  getAllBills() {
    const bills = this.findAll();
    return bills.map((b) => this.deserializeBill(b));
  }

  /**
   * Get bills by employee
   * @param {number} employeeId - Employee ID
   * @returns {Array<Object>} Array of bills
   */
  getBillsByEmployee(employeeId) {
    const bills = this.findBy({ employee_id: employeeId });
    return bills.map((b) => this.deserializeBill(b));
  }

  /**
   * Get bills with details (joined with car and employee info)
   * @returns {Array<Object>} Array of bills with details
   */
  getBillsWithDetails() {
    const stmt = this.db.prepare(`
      SELECT
        bills.*,
        cars.vin,
        cars.make,
        cars.model,
        cars.year,
        employees.name as employee_name
      FROM bills
      LEFT JOIN cars ON bills.car_id = cars.id
      LEFT JOIN employees ON bills.employee_id = employees.id
      ORDER BY bills.created_at DESC
    `);

    const bills = stmt.all();
    return bills.map((b) => this.deserializeBill(b));
  }

  /**
   * Get bill with details by ID
   * @param {number} id - Bill ID
   * @returns {Object|null} Bill with details or null
   */
  getBillWithDetails(id) {
    const stmt = this.db.prepare(`
      SELECT
        bills.*,
        cars.vin,
        cars.make,
        cars.model,
        cars.year,
        employees.name as employee_name
      FROM bills
      LEFT JOIN cars ON bills.car_id = cars.id
      LEFT JOIN employees ON bills.employee_id = employees.id
      WHERE bills.id = ?
    `);

    const bill = stmt.get(id);
    return bill ? this.deserializeBill(bill) : null;
  }

  /**
   * Search bills by buyer name or bill number
   * @param {string} searchTerm - Search term
   * @returns {Array<Object>} Array of matching bills
   */
  searchBills(searchTerm) {
    const stmt = this.db.prepare(`
      SELECT * FROM bills
      WHERE buyer_name LIKE ? OR bill_no LIKE ?
      ORDER BY created_at DESC
    `);

    const searchPattern = `%${searchTerm}%`;
    const bills = stmt.all(searchPattern, searchPattern);
    return bills.map((b) => this.deserializeBill(b));
  }

  /**
   * Deserialize bill items from JSON
   * @param {Object} bill - Bill object
   * @returns {Object} Bill with deserialized items
   */
  deserializeBill(bill) {
    if (!bill) return null;

    return {
      ...bill,
      items: bill.items ? JSON.parse(bill.items) : null,
    };
  }

  /**
   * Get statistics
   * @returns {Object} Bill statistics
   */
  getStatistics() {
    const stmt = this.db.prepare(`
      SELECT
        COUNT(*) as total_bills,
        SUM(amount) as total_revenue
      FROM bills
    `);

    const result = stmt.get();
    return {
      totalBills: result.total_bills || 0,
      totalRevenue: result.total_revenue || 0,
    };
  }
}

module.exports = BillRepository;
