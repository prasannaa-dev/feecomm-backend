var Sequelize = require('sequelize');
module.exports = (sequelize, DataTypes) => {
    const FeeForm = sequelize.define("feeform", {
      formDate: {
        type: Sequelize.DATE,
        allowNull: false,
      },
	    udiseCode: {
        type: DataTypes.STRING,
        allowNull: false,
        // Remove the unique constraint to avoid creating additional indexes
        // unique: true
      },
      schoolName: {
        type: DataTypes.STRING,
        allowNull: false,
      },
      schoolCategory: {
        type: DataTypes.ENUM('MC', 'NP', 'SF','CB'),
        allowNull: false,
      },
      schoolId: {
        type: Sequelize.STRING,
        allowNull: true,
      },
      feeformSchoolId: {
        type: Sequelize.STRING,
        allowNull: true,
      },
      address: {
        type: DataTypes.STRING,
        allowNull: false,
      },
      localityType: {
        type: DataTypes.STRING,
        allowNull: true,
      },
      locality: {
        type: DataTypes.STRING,
        allowNull: true,
      },
      correspondantOrPrincipal: {
        type: DataTypes.STRING,
        allowNull: true,
      },
      correspondantOrPrincipalName: {
        type: DataTypes.STRING,
        allowNull: true,
      },
      email: {
        type: DataTypes.STRING,
        allowNull: true,
      },
      classesFunctioning: {
        type: DataTypes.STRING,
        allowNull: true,
      },
      previousFeeCommitteeOrderValidityFromYear:{
        type: DataTypes.INTEGER,
        allowNull: true,
      },
      previousFeeCommitteeOrderValidityToYear:{
        type: DataTypes.INTEGER,
        allowNull: true,
      },
      authorisedPersonDesignation:{
        type: DataTypes.STRING,
        allowNull: true,
      },
      authorisedPersonName:{
        type: DataTypes.STRING,
        allowNull: true,
      },
      mobileNumber1: {
        type: DataTypes.BIGINT,
        allowNull: true,
      },
      mobileNumber2: {
        type: DataTypes.BIGINT,
        allowNull: true,
      },
      individualOrMultiple: {
        type: DataTypes.ENUM({
          values: ['Individual', 'Multiple']
        }),
        allowNull: false,
      },
      studentStrengthIndividual: {
        type: DataTypes.JSON, // Use JSON type for storing an object
        allowNull: true,
      },
      studentStrengthMultiple: {
        type: DataTypes.JSON, // Use JSON type for storing an object
        allowNull: true,
      },
      studentStrengthTotal: {
        type: DataTypes.INTEGER,
        allowNull: true,
      },
      totalNumberOfRteStudentsIndividual: {
        type: DataTypes.JSON, // Use JSON type for storing an object
        allowNull: true,
      },
      totalNumberOfRteStudentsMultiple: {
        type: DataTypes.JSON, // Use JSON type for storing an object
        allowNull: true,
      },
      totalNumberOfRteStudentsTotal: {
        type: DataTypes.INTEGER,
        allowNull: true,
      },
      rteAmountSanctionedIndividual: {
        type: DataTypes.JSON, // Use JSON type for storing an object
        allowNull: true,
      },
      rteAmountSanctionedMultiple: {
        type: DataTypes.JSON, // Use JSON type for storing an object
        allowNull: true,
      },
      rteAmountSanctionedTotal: {
        type: DataTypes.INTEGER,
        allowNull: true,
      },
      previousFeeCommitteeOrderFeeIndividual: {
        type: DataTypes.JSON, // Use JSON type for storing an object
        allowNull: true,
      },
      previousFeeCommitteeOrderFeeMultiple: {
        type: DataTypes.JSON, // Use JSON type for storing an object
        allowNull: true,
      },
      previousFeeCommitteeOrderFeeTotal: {
        type: DataTypes.INTEGER,
        allowNull: true,
      },
      proposedFeeIndividual: {
        type: DataTypes.JSON, // Use JSON type for storing an object
        allowNull: true,
      },
      proposedFeeMultiple: {
        type: DataTypes.JSON, // Use JSON type for storing an object
        allowNull: true,
      },
      proposedFeeTotal: {
        type: DataTypes.INTEGER,
        allowNull: true,
      },
      districtId: {
        type: DataTypes.INTEGER,
        references: {
            model: 'district',
            key: 'id'
        },
        allowNull: true,
      },
      schoolTypeId: {
        type: Sequelize.UUID,
        references: {
            model: 'school',
            key: 'id'
        },
        allowNull: true,
      },
      allocatedTo: {
        type: DataTypes.INTEGER,
        references: {
            model: 'login',
            key: 'id'
        },
        allowNull: true,
      },
      status: {
        type: DataTypes.STRING,
        defaultValue: 'Not Allocated'
      },
      // New fields for edit request functionality
      editRequestStatus: {
        type: DataTypes.ENUM('None', 'Requested', 'Approved', 'Rejected'),
        defaultValue: 'None',
        allowNull: false
      },
      editRequestDate: {
        type: DataTypes.DATE,
        allowNull: true
      },
      editRequestReason: {
        type: DataTypes.TEXT,
        allowNull: true
      },
      isFrozen: {
        type: DataTypes.BOOLEAN,
        defaultValue: false,
        allowNull: false
      }
    });

    // Add hooks to prevent duplicate UDISE codes at the application level
    FeeForm.addHook('beforeCreate', async (feeform) => {
      // Check if a record with this UDISE code already exists
      const existingForm = await FeeForm.findOne({
        where: { udiseCode: feeform.udiseCode }
      });
      
      if (existingForm) {
        throw new Error(`A school with UDISE code ${feeform.udiseCode} already exists`);
      }
    });

    // Add hook for updates too
    FeeForm.addHook('beforeUpdate', async (feeform) => {
      if (feeform.changed('udiseCode')) {
        const existingForm = await FeeForm.findOne({
          where: { 
            udiseCode: feeform.udiseCode,
            id: { [Sequelize.Op.ne]: feeform.id }
          }
        });
        
        if (existingForm) {
          throw new Error(`A school with UDISE code ${feeform.udiseCode} already exists`);
        }
      }
    });

    // Add a static method to create records with duplicate checking
    FeeForm.createWithUniqueCheck = async function(data) {
      // Use a transaction for atomicity
      const transaction = await sequelize.transaction();
      
      try {
        // Check if UDISE code already exists
        const existing = await FeeForm.findOne({
          where: { udiseCode: data.udiseCode },
          transaction
        });
        
        if (existing) {
          await transaction.rollback();
          throw new Error(`A school with UDISE code ${data.udiseCode} already exists`);
        }
        
        // Create the record if no duplicate exists
        const result = await FeeForm.create(data, { transaction });
        await transaction.commit();
        return result;
      } catch (error) {
        await transaction.rollback();
        throw error;
      }
    };

    return FeeForm;
};