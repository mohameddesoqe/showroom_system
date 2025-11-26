/**
 * Car Repository
 * Manages car CRUD operations
 */

const BaseRepository = require('./BaseRepository');

/**
 * CarRepository class
 * Handles car inventory management
 */
class CarRepository extends BaseRepository {
  /**
   * Creates a CarRepository instance
   * @param {Object} db - SQLite database instance
   * @param {Object} changeLogRepository - ChangeLogRepository instance
   */
  constructor(db, changeLogRepository) {
    super(db, 'cars', changeLogRepository);
  }

  /**
   * Create a new car
   * @param {Object} carData - Car data (vin, make, model, year, status, attributes)
   * @returns {Object} Created car
   * @throws {Error} If validation fails
   */
  createCar(carData) {
    // Validate required fields
    if (!carData.vin || !carData.make || !carData.model || !carData.year) {
      throw new Error('VIN, make, model, and year are required');
    }

    // Check for duplicate VIN
    const existing = this.findOne({ vin: carData.vin });
    if (existing) {
      throw new Error('Car with this VIN already exists');
    }

    // Validate status
    const validStatuses = ['available', 'reserved', 'sold'];
    const status = carData.status || 'available';
    if (!validStatuses.includes(status)) {
      throw new Error(`Invalid status. Must be one of: ${validStatuses.join(', ')}`);
    }

    // Validate year
    const year = parseInt(carData.year);
    if (isNaN(year) || year < 1900 || year > new Date().getFullYear() + 1) {
      throw new Error('Invalid year');
    }

    // Serialize attributes
    const attributes = carData.attributes ? JSON.stringify(carData.attributes) : null;

    // Create car
    return this.create(
      {
        vin: carData.vin,
        make: carData.make,
        model: carData.model,
        year: year,
        status: status,
        attributes: attributes,
      },
      true
    );
  }

  /**
   * Update car
   * @param {number} id - Car ID
   * @param {Object} carData - Updated car data
   * @returns {Object|null} Updated car or null if not found
   */
  updateCar(id, carData) {
    const updateData = {};

    if (carData.vin) {
      // Check for duplicate VIN
      const existing = this.findOne({ vin: carData.vin });
      if (existing && existing.id !== id) {
        throw new Error('Car with this VIN already exists');
      }
      updateData.vin = carData.vin;
    }

    if (carData.make) updateData.make = carData.make;
    if (carData.model) updateData.model = carData.model;

    if (carData.year) {
      const year = parseInt(carData.year);
      if (isNaN(year) || year < 1900 || year > new Date().getFullYear() + 1) {
        throw new Error('Invalid year');
      }
      updateData.year = year;
    }

    if (carData.status) {
      const validStatuses = ['available', 'reserved', 'sold'];
      if (!validStatuses.includes(carData.status)) {
        throw new Error(`Invalid status. Must be one of: ${validStatuses.join(', ')}`);
      }
      updateData.status = carData.status;
    }

    if (carData.attributes !== undefined) {
      updateData.attributes = carData.attributes ? JSON.stringify(carData.attributes) : null;
    }

    if (Object.keys(updateData).length === 0) {
      return this.getCarById(id);
    }

    const updated = this.update(id, updateData, true);
    return updated ? this.deserializeCar(updated) : null;
  }

  /**
   * Delete car
   * @param {number} id - Car ID
   * @returns {boolean} True if deleted, false if not found
   * @throws {Error} If car has associated bills
   */
  deleteCar(id) {
    // Check if car has associated bills
    const billCheck = this.db.prepare('SELECT COUNT(*) as count FROM bills WHERE car_id = ?').get(id);
    if (billCheck.count > 0) {
      throw new Error('Cannot delete car: associated bills exist');
    }

    return this.delete(id, true);
  }

  /**
   * Get car by ID with deserialized attributes
   * @param {number} id - Car ID
   * @returns {Object|null} Car object or null
   */
  getCarById(id) {
    const car = this.findById(id);
    return car ? this.deserializeCar(car) : null;
  }

  /**
   * Get car by VIN
   * @param {string} vin - VIN
   * @returns {Object|null} Car object or null
   */
  getCarByVin(vin) {
    const car = this.findOne({ vin });
    return car ? this.deserializeCar(car) : null;
  }

  /**
   * Get all cars with deserialized attributes
   * @returns {Array<Object>} Array of cars
   */
  getAllCars() {
    const cars = this.findAll();
    return cars.map((c) => this.deserializeCar(c));
  }

  /**
   * Get cars by status
   * @param {string} status - Car status (available, reserved, sold)
   * @returns {Array<Object>} Array of cars
   */
  getCarsByStatus(status) {
    const cars = this.findBy({ status });
    return cars.map((c) => this.deserializeCar(c));
  }

  /**
   * Search cars by make or model
   * @param {string} searchTerm - Search term
   * @returns {Array<Object>} Array of matching cars
   */
  searchCars(searchTerm) {
    const stmt = this.db.prepare(`
      SELECT * FROM cars
      WHERE make LIKE ? OR model LIKE ?
      ORDER BY created_at DESC
    `);

    const searchPattern = `%${searchTerm}%`;
    const cars = stmt.all(searchPattern, searchPattern);
    return cars.map((c) => this.deserializeCar(c));
  }

  /**
   * Update car status
   * @param {number} id - Car ID
   * @param {string} status - New status
   * @returns {Object|null} Updated car or null
   */
  updateStatus(id, status) {
    const validStatuses = ['available', 'reserved', 'sold'];
    if (!validStatuses.includes(status)) {
      throw new Error(`Invalid status. Must be one of: ${validStatuses.join(', ')}`);
    }

    return this.updateCar(id, { status });
  }

  /**
   * Deserialize car attributes from JSON
   * @param {Object} car - Car object
   * @returns {Object} Car with deserialized attributes
   */
  deserializeCar(car) {
    if (!car) return null;

    return {
      ...car,
      attributes: car.attributes ? JSON.parse(car.attributes) : null,
    };
  }

  /**
   * Get statistics
   * @returns {Object} Car statistics
   */
  getStatistics() {
    const total = this.count();
    const available = this.countBy({ status: 'available' });
    const reserved = this.countBy({ status: 'reserved' });
    const sold = this.countBy({ status: 'sold' });

    return { total, available, reserved, sold };
  }
}

module.exports = CarRepository;
