const db = require("../../../utils/sequelize.db");
const commonService = require("../../services/commonService");
const {  jwt, ERRORS, SUCCESS, Op } = require("../../helpers/index.helper");
const { successRes, errorRes } = require("../../middlewares/response.middleware")
const { Login } = require("../../models/login/login.model")
const { Sequelize } = require('sequelize');
//const { Op } = require('sequelize'); // Import Sequelize operators

const bcrypt = require('bcryptjs');
const { where } = require("sequelize");

let file = "feeform.controller";
let Jkey = process.env.JWT_SECRET_KEY;

exports.register = async (req, res) => {
  try {
      console.log('try register');
      console.log(req.body);
      let query = req.body;
      
      // Add date validation
      if (query.formDate) {
          const formDate = new Date(query.formDate);
          if (isNaN(formDate.getTime())) {
              throw new Error('Invalid formDate format');
          }
          // Format the date properly for MySQL
          query.formDate = formDate.toISOString().slice(0, 19).replace('T', ' ');
      }
      
// Generate feeformSchoolId if not provided
if (!query.feeformSchoolId) {
  // Get district number, padded to 2 digits
  const districtId = query.districtId ? 
      query.districtId.toString().padStart(2, '0') : '00';
  
  // Get school category code, ensure it's exactly 2 characters
  let categoryCode = query.schoolCategory || 'XX';
  categoryCode = categoryCode.slice(0, 2); // Limit to 2 characters
  
  // Get current year (last 2 digits only)
  const year = new Date().getFullYear().toString().slice(-2);
  
  // Get next sequential number FOR THIS SPECIFIC DISTRICT AND CATEGORY
  const latestRecord = await db.feeform.findOne({
      where: {
          districtId: query.districtId,
          schoolCategory: query.schoolCategory
      },
      order: [['createdAt', 'DESC']]
  });
  
  let serialNumber = 1;
  if (latestRecord && latestRecord.feeformSchoolId) {
      // Extract just the last 3 digits of the ID
      const lastSerialStr = latestRecord.feeformSchoolId.slice(-3);
      if (!isNaN(parseInt(lastSerialStr))) {
          serialNumber = parseInt(lastSerialStr) + 1;
      }
  }
  
  // Format as 3-digit string with leading zeros
  const serialNumberStr = serialNumber.toString().padStart(3, '0');
  
  // Set the feeformSchoolId with the exact format: DDCCYYSSS
  // DD = district (2 digits), CC = category (2 chars), YY = year (2 digits), SSS = serial (3 digits)
  query.feeformSchoolId = `${districtId}${categoryCode}${year}${serialNumberStr}`;
  console.log('Generated feeformSchoolId:', query.feeformSchoolId);
}
      const results = await commonService.insertOne(db.feeform, query);
      console.log(results);
      successRes(res, results, SUCCESS.CREATED);
  } catch (error) {
      console.log('catch', error);
      const message = error.message ? error.message : ERRORS.LISTED;
      errorRes(res, error, message, file);
  }
}

exports.getAllForms = async (req, res) => {
  try {
    const { fromDate, toDate, status, districtId, schoolCategory } = req.query;
    console.log('Filter params:', { fromDate, toDate, status, districtId, schoolCategory });
    
    let where = {};
    
    // Apply date range filter if provided
    if (fromDate && toDate) {
      const startDate = new Date(fromDate);
      const endDate = new Date(toDate);
      console.log('date range:', startDate, endDate);
      
      where.formDate = {
        [Op.between]: [startDate, endDate]
      };
    }
    
    // Apply status filter if provided
    if (status) {
      console.log('status filter:', status);
      where.status = status;
    }
    
    // Apply district filter if provided
    if (districtId) {
      console.log('district filter:', districtId);
      where.districtId = parseInt(districtId, 10);
    }
    
    // Apply school category filter if provided
    if (schoolCategory) {
      console.log('school category filter:', schoolCategory);
      where.schoolCategory = schoolCategory;
    }
    
    console.log('Final where clause:', JSON.stringify(where, null, 2));
    
    // Fetch forms first WITHOUT including allocateform references
    const allForms = await db.feeform.findAll({
      include: [
        {
          model: db.login,
          as: 'allocatedToSection',
          required: false
        }
      ],
      order: [['formDate', 'DESC']],
      where: where
    });

    // Extract form IDs
    const formIds = allForms.map(form => form.id);
    
    // Now fetch the allocateform references separately with a direct query
    let allocateformRefs = [];
    if (formIds.length > 0) {
      allocateformRefs = await db.allocateform.findAll({
        where: {
          feeformId: {
            [Op.in]: formIds
          }
        },
        order: [['createdAt', 'DESC']]
      });
    }
    
    // Create a map of form ID to its most recent allocateform
    const allocateformMap = {};
    allocateformRefs.forEach(ref => {
      if (!allocateformMap[ref.feeformId]) {
        allocateformMap[ref.feeformId] = ref;
      }
    });
    
    // Manually attach the allocateform references to the forms
    const formsWithRefs = allForms.map(form => {
      const formData = form.toJSON(); // Convert to plain object
      formData.allocateformReference = allocateformMap[form.id] || null;
      return formData;
    });
    
    console.log(`Found ${formsWithRefs.length} forms matching criteria`);
    successRes(res, formsWithRefs, SUCCESS.LISTED);
  } catch (error) {
    console.error('Error fetching forms:', error);
    const message = error.message ? error.message : ERRORS.LISTED;
    errorRes(res, error, message, file);
  }
};
// allocate.controller.js (or wherever your editAllocateForm endpoint is defined)

// allocateform.controller.js
// Add these methods to your existing fee-form.controller.js file

/**
 * Request to edit a form that's in completed status
 */
exports.requestFormEdit = async (req, res) => {
  try {
    console.log('try requestFormEdit');
    console.log(req.body);
    
    const { formId, reason } = req.body;
    
    if (!formId || !reason) {
      throw new Error('Missing required fields: formId, reason');
    }
    
    // Find the form
    const form = await db.feeform.findOne({
      where: { id: formId }
    });
    
    if (!form) {
      throw new Error('Form not found');
    }
    
    if (form.status !== 'Completed') {
      throw new Error('Only completed forms can have edit requests');
    }
    
    if (form.isFrozen) {
      throw new Error('This form is frozen and cannot be modified');
    }
    
    if (form.editRequestStatus === 'Requested') {
      throw new Error('An edit request is already pending for this form');
    }
    
    // Update the form with edit request information
    const updateQuery = {
      body: {
        editRequestStatus: 'Requested',
        editRequestDate: new Date(),
        editRequestReason: reason
      },
      where: { id: formId }
    };
    
    const results = await commonService.update(db.feeform, updateQuery);
    successRes(res, results, SUCCESS.UPDATED);
  } catch (error) {
    console.log('catch', error);
    const message = error.message ? error.message : ERRORS.UPDATED;
    errorRes(res, error, message, file);
  }
};
/**
 * Admin: Process an edit request (approve or reject)
 */
exports.processEditRequest = async (req, res) => {
  try {
    console.log('try processEditRequest');
    console.log(req.body);
    
    const { formId, action } = req.body;
    
    if (!formId || !action) {
      throw new Error('Missing required fields: formId, action');
    }
    
    if (action !== 'approve' && action !== 'reject') {
      throw new Error('Action must be either "approve" or "reject"');
    }
    
    // Find the form
    const form = await db.feeform.findOne({
      where: { 
        id: formId,
        editRequestStatus: 'Requested'
      }
    });
    
    if (!form) {
      throw new Error('Form not found or no pending edit request');
    }
    
    // Update the form with admin's decision
    const updateQuery = {
      body: {
        editRequestStatus: action === 'approve' ? 'Approved' : 'Rejected'
      },
      where: { id: formId }
    };
    
    const results = await commonService.update(db.feeform, updateQuery);
    successRes(res, results, SUCCESS.UPDATED);
  } catch (error) {
    console.log('catch', error);
    const message = error.message ? error.message : ERRORS.UPDATED;
    errorRes(res, error, message, file);
  }
};
/**
 * Admin: Unfreeze a form to allow edit requests
 */
exports.unfreezeForm = async (req, res) => {
  try {
    console.log('try unfreezeForm');
    console.log(req.body);
    
    const { formId } = req.body;
    
    if (!formId) {
      throw new Error('Missing required field: formId');
    }
    
    // Find the form
    const form = await db.feeform.findOne({
      where: { id: formId }
    });
    
    if (!form) {
      throw new Error('Form not found');
    }
    
    if (!form.isFrozen) {
      throw new Error('Form is not currently frozen');
    }
    
    // Update the form as unfrozen
    const updateQuery = {
      body: {
        isFrozen: false
        // Keep editRequestStatus as 'None' since unfreezing doesn't automatically create a request
      },
      where: { id: formId }
    };
    
    const results = await commonService.update(db.feeform, updateQuery);
    successRes(res, results, SUCCESS.UPDATED);
  } catch (error) {
    console.log('catch', error);
    const message = error.message ? error.message : ERRORS.UPDATED;
    errorRes(res, error, message, file);
  }
};
/**
 * Admin: Freeze a form to prevent any future edit requests
 */
exports.freezeForm = async (req, res) => {
  try {
    console.log('try freezeForm');
    console.log(req.body);
    
    const { formId } = req.body;
    
    if (!formId) {
      throw new Error('Missing required field: formId');
    }
    
    // Find the form
    const form = await db.feeform.findOne({
      where: { id: formId }
    });
    
    if (!form) {
      throw new Error('Form not found');
    }
    
    // Update the form as frozen
    const updateQuery = {
      body: {
        isFrozen: true,
        // Reset any pending edit requests
        editRequestStatus: 'None',
        editRequestReason: null,
        editRequestDate: null
      },
      where: { id: formId }
    };
    
    const results = await commonService.update(db.feeform, updateQuery);
    successRes(res, results, SUCCESS.UPDATED);
  } catch (error) {
    console.log('catch', error);
    const message = error.message ? error.message : ERRORS.UPDATED;
    errorRes(res, error, message, file);
  }
};
/**
 * Complete an approved edit
 */
exports.completeEdit = async (req, res) => {
  try {
    console.log('try completeEdit');
    console.log(req.body);
    
    const { formId, formData, userId } = req.body;
    
    if (!formId || !formData || !userId) {
      throw new Error('Missing required fields');
    }
    
    // Find the form
    const form = await db.feeform.findOne({
      where: { 
        id: formId,
        editRequestStatus: 'Approved'
      }
    });
    
    if (!form) {
      throw new Error('Form not found or edit not approved');
    }
    
    // Update the form with new data
    const updateData = {
      ...formData,
      editRequestStatus: 'None',
      editRequestReason: null,
      editRequestDate: null,
      lastEditedBy: userId
    };
    
    const updateQuery = {
      body: updateData,
      where: { id: formId }
    };
    
    const results = await commonService.update(db.feeform, updateQuery);
    successRes(res, results, SUCCESS.UPDATED);
  } catch (error) {
    console.log('catch', error);
    const message = error.message ? error.message : ERRORS.UPDATED;
    errorRes(res, error, message, file);
  }
};

/**
 * Get all pending edit requests (for admin dashboard)
 */
exports.getPendingEditRequests = async (req, res) => {
  try {
    console.log('try getPendingEditRequests');
    
    const pendingRequests = await db.feeform.findAll({
      where: {
        editRequestStatus: 'Requested'
      },
      include: [
        {
          model: db.login,
          as: 'allocatedToSection',
          required: false,
          attributes: ['userName', 'userType', 'id']
        }
      ],
      order: [['editRequestDate', 'DESC']]
    });
    
    successRes(res, pendingRequests, SUCCESS.LISTED);
  } catch (error) {
    console.log('catch', error);
    const message = error.message ? error.message : ERRORS.LISTED;
    errorRes(res, error, message, file);
  }
};
exports.getAllFormsBySection = async (req, res) => {
  try {
    const { fromDate, toDate, status, section, districtId, schoolCategory } = req.query;
    console.log('Filters for section view:', { fromDate, toDate, status, section, districtId, schoolCategory });
    
    let where = {};
    
    // Always filter by section - this is required for section view
    if (section) {
      where.allocatedTo = section;
    } else {
      throw 'Please provide section id';
    }
    
    // Apply date range filter if provided
    if (fromDate && toDate) {
      const startDate = new Date(fromDate);
      const endDate = new Date(toDate);
      console.log('date range:', startDate, endDate);
      
      where.formDate = {
        [Op.between]: [startDate, endDate]
      };
    }
    
    // Apply status filter if provided
    if (status) {
      console.log('status filter:', status);
      where.status = status;
    }
    
    // Apply district filter if provided
    if (districtId) {
      console.log('district filter:', districtId);
      where.districtId = parseInt(districtId, 10);
    }
    
    // Apply school category filter if provided
    if (schoolCategory) {
      console.log('school category filter:', schoolCategory);
      where.schoolCategory = schoolCategory;
    }
    
    // Fetch all posts with ALL fields
    const posts = await db.feeform.findAll({
      include: [
        {
          model: db.login,
          as: 'allocatedToSection',
          required: false
        },
        {
          model: db.allocateform,
          as: 'allocateformReference',
          required: false
          // Don't specify attributes to get ALL fields
        }
      ],
      order: [['formDate', 'DESC']],
      where: where
    });
    
    successRes(res, posts, SUCCESS.LISTED);
  } catch (error) {
    console.error('Error fetching posts:', error);
    const message = error.message ? error.message : ERRORS.LISTED;
    errorRes(res, error, message, file);
  }
};
    exports.getPendingForms = async (req, res) => {
      try {
        console.log('try', req)
        const { fromDate, toDate, status, section } = req.query;
        console.log(fromDate, toDate, status);
        const startDate = fromDate ? new Date(fromDate) : null;
        const endDate = toDate ? new Date(toDate) : null;
        console.log(startDate, endDate);
        let where = {}
        where.status = 'Pending';

        if(startDate && endDate){
          console.log('date coming ', startDate, endDate);
          where.formDate = {
              [Op.between]: [startDate, endDate]
            }
        }

        // Fetch all posts
        const posts = await db.feeform.findAll({
          include: [
            {
                model: db.login, // Include the Login model
                as: 'allocatedToSection', // Alias used in the association
                required: false, 
                attributes: ['userName', 'userType', 'id'], // Only select relevant fields
            },
          ],
          order: [['formDate', 'DESC']], // Optionally, order by upload date
          where: where
        });
        successRes(res, posts, SUCCESS.LISTED);
      } catch (error) {
        console.error('Error fetching posts:', error);
        const message = error.message ? error.message : ERRORS.LISTED;
        errorRes(res, error, message, file);
      }

    };

    exports.getFormById = async (req, res) => {
      try {

        let where = {}

        if(req.query.id){
          console.log('id coming ', req.query.id);
          where.id = req.query.id
        }
        else  
          throw 'Pls provide id';

        // Fetch all posts
        const posts = await db.feeform.findOne({
          include: [
            {
                model: db.login, // Include the Login model
                as: 'allocatedToSection', // Alias used in the association
                required: false, 
                attributes: ['userName', 'userType', 'id'], // Only select relevant fields
            },
          ],
          order: [['formDate', 'DESC']], // Optionally, order by upload date
          where: where
        });
        successRes(res, posts, SUCCESS.LISTED);
      } catch (error) {
        console.error('Error fetching posts:', error);
        const message = error.message ? error.message : ERRORS.LISTED;
        errorRes(res, error, message, file);
      }

    };


// The existing controller function can handle both allocation and reallocation
// We just need to ensure the frontend sends the correct ID and allocatedTo value

exports.allocateFeeForm = async (req, res) => {
  try {
      let query = {};
      query.body = req.body;
      
      // Set the status to "Allocated" (this works for both initial allocation and reallocation)
      query.body.status = "Allocated"
      console.log('query.body ', query.body);
      
      // Check if `id` is provided and fetch the form
      if (req.query.id && req.body.allocatedTo) {
          query.where = { id: req.query.id };
          console.log('query ', query);
          const updateResult = await commonService.update(db.feeform, query);
          console.log('Form updated with allocation details');
          successRes(res, updateResult, SUCCESS.UPDATED);
      } else {
          throw 'Please provide valid inputs';
      }
  } catch (error) {
      console.log('Error updating form allocation:', error);
      const message = error.message ? error.message : ERRORS.GENERIC;
      errorRes(res, null, "Error updating form allocation:", ERRORS.UPDATED);
  }
}

// Add this new function to your fee-form.controller.js file

exports.getFilteredSchools = async (req, res) => {
  try {
    const { districtId, schoolCategory } = req.query;
    let where = {};
    
    // Apply district filter if provided
    if (districtId) {
      where.districtId = districtId;
    }
    
    // Apply school category filter if provided
    if (schoolCategory) {
      where.schoolCategory = schoolCategory;
    }
    
    // Fetch schools based on filter criteria
    const schools = await db.feeform.findAll({
      where: where,
      include: [
        {
          model: db.district,
          as: 'districtDetails',
          required: false,
          attributes: ['id', 'name']
        },
        {
          model: db.school,
          as: 'schoolDetails',
          required: false,
          attributes: ['id', 'name']
        }
      ],
      attributes: [
        'id',
        'feeformSchoolId', 
        'schoolName', 
        'districtId', 
        'schoolCategory'
      ]
    });
    
    successRes(res, schools, SUCCESS.LISTED);
  } catch (error) {
    console.error('Error fetching filtered schools:', error);
    const message = error.message ? error.message : ERRORS.LISTED;
    errorRes(res, error, message, file);
  }
};

// Add this function to get statistics of forms by district
exports.getFormsByDistrict = async (req, res) => {
  try {
    // Use Sequelize aggregation to count forms by district
    const formsByDistrict = await db.feeform.findAll({
      attributes: [
        'districtId',
        [Sequelize.fn('COUNT', Sequelize.col('id')), 'formCount']
      ],
      include: [
        {
          model: db.district,
          as: 'districtDetails',
          attributes: ['name'],
          required: true
        }
      ],
      group: ['districtId', 'districtDetails.id', 'districtDetails.name']
    });
    
    successRes(res, formsByDistrict, SUCCESS.LISTED);
  } catch (error) {
    console.error('Error fetching forms by district:', error);
    const message = error.message ? error.message : ERRORS.LISTED;
    errorRes(res, error, message, file);
  }
};

// Add this function to get statistics of forms by school category
exports.getFormsBySchoolCategory = async (req, res) => {
  try {
    // Use Sequelize aggregation to count forms by school category
    const formsByCategory = await db.feeform.findAll({
      attributes: [
        'schoolCategory',
        [Sequelize.fn('COUNT', Sequelize.col('id')), 'formCount']
      ],
      include: [
        {
          model: db.school,
          as: 'schoolDetails',
          attributes: ['name'],
          required: true
        }
      ],
      group: ['schoolCategory', 'schoolDetails.id', 'schoolDetails.name']
    });
    
    successRes(res, formsByCategory, SUCCESS.LISTED);
  } catch (error) {
    console.error('Error fetching forms by school category:', error);
    const message = error.message ? error.message : ERRORS.LISTED;
    errorRes(res, error, message, file);
  }
};
exports.getDistricts = async (req, res) => {
  try {
    console.log('Fetching districts');
    // Ensure we're returning the right format
    const districts = await db.district.findAll({
      attributes: ['id', 'name']
    });
    
    console.log(`Found ${districts.length} districts`);
    successRes(res, districts, SUCCESS.LISTED);
  } catch (error) {
    console.error('Error fetching districts:', error);
    const message = error.message ? error.message : ERRORS.LISTED;
    errorRes(res, error, message, file);
  }
};

exports.getSchoolType = async (req, res) => {
  try {
    console.log('Fetching school types');
    // Since schoolCategory is an ENUM, we can either:
    // 1. Query the database if you store these as records
    const school = await db.school.findAll({
      attributes: ['id', 'name']
    });
    
    // 2. Or if no records in DB, create them from the ENUM values
    if (!school || school.length === 0) {
      // Get ENUM values from your model definition
      const enumValues = [
        { id: 'MC', name: 'Municipal Corporation' },
        { id: 'NP', name: 'Non-Profit' },
        { id: 'SF', name: 'Self-Financed' },
        { id: 'CB', name: 'Central Board' }
      ];
      console.log('No school types found in DB, using enum values:', enumValues);
      successRes(res, enumValues, SUCCESS.LISTED);
    } else {
      console.log(`Found ${school.length} school types`);
      successRes(res, school, SUCCESS.LISTED);
    }
  } catch (error) {
    console.error('Error fetching school types:', error);
    const message = error.message ? error.message : ERRORS.LISTED;
    errorRes(res, error, message, file);
  }
};
exports.getAllFormsByFilter = async (req, res) => {
  try {
    const { fromDate, toDate, status, section, districtId, schoolCategory } = req.query;
    console.log('Filters for report view:', { fromDate, toDate, status, section, districtId, schoolCategory });
    
    let where = {};
    
    // Apply date range filter if provided
    if (fromDate && toDate) {
      const startDate = new Date(fromDate);
      const endDate = new Date(toDate);
      console.log('date range:', startDate, endDate);
      
      where.formDate = {
        [Op.between]: [startDate, endDate]
      };
    }
    
    // Apply status filter if provided
    if (status) {
      console.log('status filter:', status);
      where.status = status;
    }
    
    // Apply district filter if provided
    if (districtId) {
      console.log('district filter:', districtId);
      where.districtId = parseInt(districtId, 10);
    }
    
    // Apply school category filter if provided
    if (schoolCategory) {
      console.log('school category filter:', schoolCategory);
      where.schoolCategory = schoolCategory;
    }
    
    // Apply section filter if provided
    if (section) {
      where.allocatedTo = section;
    }
    
    // Fetch all posts with ALL fields
    const posts = await db.feeform.findAll({
      include: [
        {
          model: db.login,
          as: 'allocatedToSection',
          required: false
        },
        {
          model: db.allocateform,
          as: 'allocateformReference', 
          required: false
          // Don't specify attributes to get ALL fields
        }
      ],
      order: [['formDate', 'DESC']],
      where: where
    });
    
    successRes(res, posts, SUCCESS.LISTED);
  } catch (error) {
    console.error('Error fetching posts:', error);
    const message = error.message ? error.message : ERRORS.LISTED;
    errorRes(res, error, message, file);
  }
};


exports.getAllFormsByStatusFeeform = async (req, res) => {
try {
  const { fromDate, toDate, section, status } = req.query;
  console.log(fromDate, toDate, section);
  let where = {};
  
  // Parsing date range
  const startDate = fromDate ? new Date(fromDate) : null;
  const endDate = toDate ? new Date(toDate) : null;
  console.log(startDate, endDate);

  // Construct where clause
  if(status){
    where = { 
      status: status  // Filter FeeForm by status 'Allocated'
    };
  }
  else
    throw 'Pls provide status';

  // Add additional filters if date range is provided
  if (startDate && endDate) {
    console.log('date coming ', startDate, endDate);
    where.formDate = {
      [Op.between]: [startDate, endDate]
    };
  }

  // Filter by section if provided
  if (section) {
    where.allocatedTo = section;
  }

  // Fetch FeeForm records with associated AllocateForm, filtered by both status
  const posts = await db.feeform.findAll({
    include: [
      {
        model: db.login, // Include the Login model for 'allocatedToSection'
        as: 'allocatedToSection', // Alias used in the association
        required: false,
        attributes: ['userName', 'userType', 'id'], // Only select relevant fields
      },
      {
        model: db.allocateform, // Include the AllocateForm model
        as: 'allocateformReference', // Alias for the associated AllocateForm
        required: false, // Ensure it's joined, but can be null
        // where: {
        //   status: 'Approved', // Filter AllocateForm by status 'Approved'
        // },
        attributes: [
          'feeformId', // Include the relevant fields
              'allocatedTo',
              'proposedFeeLkg',
              'previousOrderFeeLkg',
              'proposedFeeUkg',
              'previousOrderFeeUkg',
              'proposedFeeFirst',
              'previousOrderFeeFirst',
              'proposedFeeSecond',
              'previousOrderFeeSecond',
              'proposedFeeThird',
              'previousOrderFeeThird',
              'proposedFeeFour',
              'previousOrderFeeFour',
              'proposedFeeFive',
              'previousOrderFeeFive',
              'proposedFeeSix',
              'previousOrderFeeSix',
              'proposedFeeSeven',
              'previousOrderFeeSeven',
              'proposedFeeEight',
              'previousOrderFeeEight',
              'proposedFeeNine',
              'previousOrderFeeNine',
              'proposedFeeTen',
              'previousOrderFeeTen',
              'proposedFeeEleven',
              'previousOrderFeeEleven',
              'proposedFeeTwelve',
              'previousOrderFeeTwelve',
              'status'
          // Include any other relevant fields from AllocateForm
        ],
      },
    ],
    order: [['formDate', 'DESC']], // Optionally, order by upload date
    where: where
  });

  // Send success response with the fetched records
  successRes(res, posts, SUCCESS.LISTED); 
} catch (error) {
  console.error('Error fetching posts:', error);
  const message = error.message || ERRORS.LISTED;
  errorRes(res, error, message, file); // Send error response
}
};

exports.getAllFormsByStatusAllocateForm = async (req, res) => {
  try {
    const { fromDate, toDate, section, status } = req.query;
    console.log(fromDate, toDate, section);
    let where = {};
    
    // Parsing date range
    const startDate = fromDate ? new Date(fromDate) : null;
    const endDate = toDate ? new Date(toDate) : null;
    console.log(startDate, endDate);
    if(!status)
      throw 'Pls provide status';
  
    // Add additional filters if date range is provided
    if (startDate && endDate) {
      console.log('date coming ', startDate, endDate);
      where.formDate = {
        [Op.between]: [startDate, endDate]
      };
    }
  
    // Filter by section if provided
    if (section) {
      where.allocatedTo = section;
    } 
  
    // Fetch FeeForm records with associated AllocateForm, filtered by both status
    const posts = await db.feeform.findAll({
      include: [
        {
          model: db.login, // Include the Login model for 'allocatedToSection'
          as: 'allocatedToSection', // Alias used in the association
          required: false,
          attributes: ['userName', 'userType', 'id'], // Only select relevant fields
        },
        {
          model: db.allocateform, // Include the AllocateForm model
          as: 'allocateformReference', // Alias for the associated AllocateForm
          required: false, // Ensure it's joined, but can be null
          where: {
            status: 'Completed', // Filter AllocateForm by status 'Approved'
          },
          attributes: [
            'feeformId', // Include the relevant fields
              'allocatedTo',
              'proposedFeeLkg',
              'previousOrderFeeLkg',
              'proposedFeeUkg',
              'previousOrderFeeUkg',
              'proposedFeeFirst',
              'previousOrderFeeFirst',
              'proposedFeeSecond',
              'previousOrderFeeSecond',
              'proposedFeeThird',
              'previousOrderFeeThird',
              'proposedFeeFour',
              'previousOrderFeeFour',
              'proposedFeeFive',
              'previousOrderFeeFive',
              'proposedFeeSix',
              'previousOrderFeeSix',
              'proposedFeeSeven',
              'previousOrderFeeSeven',
              'proposedFeeEight',
              'previousOrderFeeEight',
              'proposedFeeNine',
              'previousOrderFeeNine',
              'proposedFeeTen',
              'previousOrderFeeTen',
              'proposedFeeEleven',
              'previousOrderFeeEleven',
              'proposedFeeTwelve',
              'previousOrderFeeTwelve',
              'status',
           
            // Include any other relevant fields from AllocateForm
          ],
        },
      ],
      order: [['formDate', 'DESC']], // Optionally, order by upload date
      where: where
    });
  
    // Send success response with the fetched records
    successRes(res, posts, SUCCESS.LISTED); 
  } catch (error) {
    console.error('Error fetching posts:', error);
    const message = error.message || ERRORS.LISTED;
    errorRes(res, error, message, file); // Send error response
  }
  };

  exports.getFeeFormByFeeformId = async (req, res) => {
    try {

      let where = {}

      if(req.query.feeformId){
        console.log('id coming ', req.query.feeformId);
        where.id = req.query.feeformId
      }
      else  
        throw 'Pls provide feeformId';

      // Fetch all posts
      const posts = await db.feeform.findOne({
        where: where
      });

      // Check if the post exists
      if (!posts) {
        throw new Error('No records found for the given feeformId');
      }
      successRes(res, posts, SUCCESS.LISTED);
    } catch (error) {
      console.error('Error fetching posts:', error);
      const message = error.message ? error.message : ERRORS.LISTED;
      errorRes(res, error, message, file);
    }

  };
/**
 * View a single form in detail with all associations
 */
exports.viewFormDetails = async (req, res) => {
  try {
    console.log('Fetching detailed form view');
    
    const { id } = req.query;
    
    if (!id) {
      throw new Error('Missing required field: id');
    }
    
    // Find the form with all related data
    const form = await db.feeform.findOne({
      where: { id },
      include: [
        {
          model: db.login,
          as: 'allocatedToSection',
          required: false,
          attributes: ['userName', 'userType', 'id']
        },
        {
          model: db.district,
          as: 'districtDetails',
          required: false,
          attributes: ['id', 'name']
        },
        {
          model: db.school,
          as: 'schoolDetails',
          required: false,
          attributes: ['id', 'name']
        },
        {
          model: db.allocateform,
          as: 'allocateformReference',
          required: false
        }
      ]
    });
    
    if (!form) {
      throw new Error('Form not found');
    }
    
    successRes(res, form, SUCCESS.LISTED);
  } catch (error) {
    console.error('Error fetching form details:', error);
    const message = error.message ? error.message : ERRORS.LISTED;
    errorRes(res, error, message, file);
  }
};

/**
 * Update an existing form (for admin/entry users)
 */
exports.updateForm = async (req, res) => {
  try {
    console.log('Updating form');
    console.log(req.body);
    
    const { id, ...updateData } = req.body;
    
    if (!id) {
      throw new Error('Missing required field: id');
    }
    
    // Find the form first
    const form = await db.feeform.findOne({
      where: { id }
    });
    
    if (!form) {
      throw new Error('Form not found');
    }
    
    // Format date if provided
    if (updateData.formDate) {
      const formDate = new Date(updateData.formDate);
      if (isNaN(formDate.getTime())) {
        throw new Error('Invalid formDate format');
      }
      updateData.formDate = formDate.toISOString().slice(0, 19).replace('T', ' ');
    }
    
    // Prepare update query
    const updateQuery = {
      body: updateData,
      where: { id }
    };
    
    // Update the form
    const results = await commonService.update(db.feeform, updateQuery);
    successRes(res, results, SUCCESS.UPDATED);
  } catch (error) {
    console.log('Error updating form:', error);
    const message = error.message ? error.message : ERRORS.UPDATED;
    errorRes(res, error, message, file);
  }
};

/**
 * Delete a form (should be restricted to admin users)
 */
exports.deleteForm = async (req, res) => {
  try {
    console.log('Deleting form');
    
    const { id } = req.query;
    
    if (!id) {
      throw new Error('Missing required field: id');
    }
    
    // Find the form first
    const form = await db.feeform.findOne({ where: { id } });

    if (!form) {
      throw new Error('Form not found');
    }

    // Delete all allocations related to this form
    await db.allocateform.destroy({
      where: { feeformId: id }
    });

    // Now delete the form
    await db.feeform.destroy({
      where: { id }
    });

    successRes(res, { message: "Form and its allocations deleted successfully" }, SUCCESS.DELETED);
  } catch (error) {
    console.log('Error deleting form:', error);
    const message = error.message ? error.message : ERRORS.DELETED;
    errorRes(res, error, message, file);
  }
};

  
  exports.allFormsCountAdmin = async (req, res) => {
    try {

      // Fetch all posts
      const posts = await db.feeform.findAll({});
      successRes(res, posts.length, SUCCESS.LISTED);
    } catch (error) {
      console.error('Error fetching posts:', error);
      const message = error.message ? error.message : ERRORS.LISTED;
      errorRes(res, error, message, file);
    }

  };

  exports.allFormsCountSection = async (req, res) => {
    try {
      const { section } = req.query;
      let where = {}
      // Filter by section if provided
      if (section) {
        where.allocatedTo = section;
      }
      else
        throw 'Pls provide section id';
      // Fetch all posts
      const posts = await db.feeform.findAll({
        where: where
      });
      successRes(res, posts.length, SUCCESS.LISTED);
    } catch (error) {
      console.error('Error fetching posts:', error);
      const message = error.message ? error.message : ERRORS.LISTED;
      errorRes(res, error, message, file);
    }

  };

  
  exports.recentFormsAdmin = async (req, res) => {
    try {

      // Fetch all posts
      const posts = await db.feeform.findAll({
        limit: 5, // Limit to 5 records
        order: [['formDate', 'DESC']] // Order by the createdAt field in descending order (most recent first)
      });
      successRes(res, posts, SUCCESS.LISTED);
    } catch (error) {
      console.error('Error fetching posts:', error);
      const message = error.message ? error.message : ERRORS.LISTED;
      errorRes(res, error, message, file);
    }

  };

  exports.recentFormsSection = async (req, res) => {
    try {
      const { section } = req.query;
      let where = {}
      // Filter by section if provided
      if (section) {
        where.allocatedTo = section;
      }
      else
        throw 'Pls provide section id';
      // Fetch all posts
      const posts = await db.feeform.findAll({
        where: where,
        limit: 5, // Limit to 5 records
        order: [['formDate', 'DESC']] // Order by the createdAt field in descending order (most recent first)
      });
      successRes(res, posts, SUCCESS.LISTED);
    } catch (error) {
      console.error('Error fetching posts:', error);
      const message = error.message ? error.message : ERRORS.LISTED;
      errorRes(res, error, message, file);
    }

  };