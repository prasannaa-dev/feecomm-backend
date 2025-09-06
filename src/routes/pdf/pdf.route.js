// src/routes/pdf/pdf.route.js
module.exports = function(app) {
  console.log('Registering PDF routes');
  const pdfController = require('../../controllers/pdf/pdf.controller');
  const objectionController = require('../../controllers/pdf/objection.controller');
  const { verifyToken } = require('../../helpers/jwt.helper');
  
  console.log('PDF controllers loaded');
  
  // Approval PDF generation endpoint
  app.post(
    "/pdf/generate-approval-pdf",
    [verifyToken],
    pdfController.generateApprovalPDF
  );
  
  // Objection PDF generation endpoint
  app.post(
    "/pdf/generate-objection-pdf",
    [verifyToken],
    objectionController.generateObjectionPDF
  );
  
  console.log('PDF routes registered');
};