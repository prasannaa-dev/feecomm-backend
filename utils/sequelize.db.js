const Sequelize = require("sequelize");
const { schema, utils } = require("../src/models/index.model");

const sequelize = new Sequelize(process.env.DB_URI, {
    logging: false,
    define: {
        timestamps: true,
        freezeTableName: true,
    },
    dialect: 'mysql',
    // Add these options to prevent automatic alterations
    sync: {
        alter: false, // Do not auto-alter tables on sync
        force: false  // Do not drop and recreate tables
    }
});

const db = {};
db.Sequelize = Sequelize;
db.sequelize = sequelize;

db.login = require("../src/models/login/login.model.js")(sequelize, Sequelize);
db.feeform = require("../src/models/fee-form/fee-form.model.js")(sequelize, Sequelize);
db.district = require("../src/models/fee-form/district.model.js")(sequelize, Sequelize);
db.school = require("../src/models/fee-form/school.model.js")(sequelize, Sequelize);
db.allocateform = require("../src/models/allocate-form/allocate-form.model.js")(sequelize, Sequelize);

// Define associations
db.feeform.hasOne(db.allocateform, { foreignKey: 'feeformId', as: 'allocateformReference' });
db.feeform.belongsTo(db.login, { as: 'allocatedToSection', foreignKey: 'allocatedTo' });
db.allocateform.belongsTo(db.feeform, { as: 'feeformReference', foreignKey: 'feeformId' });
db.allocateform.belongsTo(db.login, { as: 'allocatedToSection', foreignKey: 'allocatedTo' });

schema.forEach(x => {
    console.log(x.model);
     if(x.model == 'login' || x.model == 'feeform' || x.model == 'district' || x.model == 'school' ||
        x.model == 'allocateform'
     ){ 
        console.log('if ', x.table);
    }
    else {
        db[x.model] = sequelize.define(x.table, x.path.schema, x.path.utils);
        db[x.model].associate = x.path.associate;
    }
});

Object.keys(db).forEach(function (modelName) {
    if (modelName != 'Sequelize' && modelName != 'sequelize') {
        if (db[modelName].associate) {
            db[modelName].associate(db[modelName], db)
        }
    }
})

// Custom sync function that prevents altering existing tables
db.safeSync = async () => {
    try {
        // Only create tables that don't exist, don't modify existing ones
        await sequelize.sync({ alter: false, force: false });
        console.log("Database synced successfully without altering existing tables");
        
        // Manually handle any crucial indexes for the feeform table
        await sequelize.query(`
            CREATE UNIQUE INDEX IF NOT EXISTS idx_feeform_udise_code 
            ON feeform (udiseCode);
        `).catch(err => {
            // If index already exists or other issue, log and continue
            console.warn("Note about index creation:", err.message);
        });
        
        return true;
    } catch (error) {
        console.error("Database sync error:", error);
        return false;
    }
};

module.exports = db;