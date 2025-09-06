const { DATE } = require("sequelize"); 
var Sequelize = require('sequelize');  

module.exports = (sequelize, DataTypes) => {   
  const Login = sequelize.define("login", {     
    userType: {       
      type: DataTypes.ENUM({         
        values: ['Report', 'Section', 'Admin', 'Entry']       
      }),       
      allowNull: false,     
    },     
    userName: {       
      type: DataTypes.STRING,       
      allowNull: false,       
      // Remove the unique constraint here as it's creating an index       
      // unique: true,       
      validate: {         
        // Modified regex to allow spaces as well as alphanumeric characters
        is: /^[0-9a-zA-Z\s]+$/,  // Spaces are now allowed with \s
        len: [1, 255],  // Optional: Set length validation if needed       
      }     
    },     
    password: {       
      type: DataTypes.STRING,       
      allowNull: false,       
      validate: {         
        is: /^[a-zA-Z0-9$./]*$/,  // Allow alphanumeric, $, and ./ characters (used in bcrypt hashes)       
      }     
    },     
    status: {       
      type: DataTypes.STRING,       
      allowNull: false,       
      defaultValue: 'pending',       
      validate: {         
        isIn: [['pending', 'approved', 'rejected']]       
      }     
    },     
    sessionActive: {       
      type: DataTypes.BOOLEAN,       
      defaultValue: false     
    },     
    lastLoginDate: {       
      type: DataTypes.DATE,       
      allowNull: true     
    }   
  });      
  
  // Add a hook to check for username uniqueness at the application level   
  // instead of relying on a database constraint   
  Login.addHook('beforeCreate', async (user) => {     
    const existingUser = await Login.findOne({       
      where: { userName: user.userName }     
    });          
    
    if (existingUser) {       
      throw new Error(`Username ${user.userName} is already taken`);     
    }   
  });      
  
  // Add a hook for updates too   
  Login.addHook('beforeUpdate', async (user) => {     
    if (user.changed('userName')) {       
      const existingUser = await Login.findOne({         
        where: {            
          userName: user.userName,           
          id: { [Sequelize.Op.ne]: user.id }         
        }       
      });              
      
      if (existingUser) {         
        throw new Error(`Username ${user.userName} is already taken`);       
      }     
    }   
  });      
  
  return Login; 
};