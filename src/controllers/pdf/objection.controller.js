// src/controllers/pdf/objection.controller.js
const puppeteer = require('puppeteer');
const path = require('path');
const fs = require('fs');
const db = require("../../../utils/sequelize.db");
const { successRes, errorRes } = require("../../middlewares/response.middleware");
const { SUCCESS, ERRORS } = require("../../helpers/index.helper");

let file = "objection.controller";

exports.generateObjectionPDF = async (req, res) => {
  let browser = null;
  try {
    console.log('Generating objection PDF');
    const { feeformId, allocatedTo, date } = req.body;
    
    if (!feeformId) {
      throw new Error('Missing required field: feeformId');
    }
    
    // Fetch school details and student strength
    const feeformResponse = await db.feeform.findOne({
      where: { id: feeformId }
    });
    
    if (!feeformResponse) {
      throw new Error('Fee form not found');
    }
    
    // Fetch allocate form data which contains objection details
    const allocateFormResponse = await db.allocateform.findOne({
      where: { 
        feeformId: feeformId,
        allocatedTo: allocatedTo || (req.user ? req.user.id : null)
      }
    });
    
    if (!allocateFormResponse) {
      throw new Error('Allocated form data not found');
    }
    
    // Process the basic school data
    const schoolDetails = {
      code: feeformResponse.feeformSchoolId || '',
      name: feeformResponse.schoolName || '',
      address: feeformResponse.address || ''
    };
    
    // Create HTML content for the PDF - using a structure similar to React components
    const pdfContent = `
      <html>
      <head>
        <style>
          body {
            font-family: Arial, sans-serif;
            margin: 0;
            padding: 0;
          }
          .page-break {
            page-break-after: always;
          }
          .section-break {
            margin-bottom: 20px;
          }
          table {
            width: 100%;
            border-collapse: collapse;
            margin-bottom: 20px;
            table-layout: fixed;
          }
          th, td {
            border: 1px solid #000;
            padding: 8px;
            font-size: 12px;
          }
          th {
            background-color: #f3f4f6;
            font-weight: bold;
          }
          .text-center {
            text-align: center;
          }
          .text-right {
            text-align: right;
          }
          .font-bold {
            font-weight: bold;
          }
          .break-words {
            word-wrap: break-word;
          }
          .whitespace-normal {
            white-space: normal;
          }
          .mb-6 {
            margin-bottom: 24px;
          }
          .mb-4 {
            margin-bottom: 16px;
          }
          .mb-8 {
            margin-bottom: 32px;
          }
          .mb-48 {
            margin-bottom: 48px;
          }
          .mx-auto {
            margin-left: auto;
            margin-right: auto;
          }
          .w-full {
            width: 100%;
          }
          .p-6 {
            padding: 24px;
          }
        </style>
      </head>
      <body>
        <div style="padding: 20px; max-width: 800px; margin: 0 auto; font-family: Arial, sans-serif;">
          <!-- Account 1 Format -->
          <div class="section-break">
            <div style="text-align: right; margin-bottom: 10px;">
              <p style="margin: 0;">School Code: ${schoolDetails.code}</p>
            </div>
            
            <div class="mb-8">
              <h2 class="text-center font-bold mb-6" style="font-size: 18px; text-align: center; font-weight: bold; margin-bottom: 24px;">Account (PART-I)</h2>
              <h3 class="text-center mb-4" style="font-size: 16px; text-align: center; margin-bottom: 16px;">Salary, Allowances, Welfare Scheme and other Welfare Activities</h3>
              
              <div class="mb-8">
                <h4 class="font-semibold mb-4" style="font-size: 14px; font-weight: 600; margin-bottom: 16px;">A. Salary and Allowances</h4>
                <div class="overflow-x-auto">
                  <table class="w-full border-collapse border mb-48" style="width: 100%; border-collapse: collapse; margin-bottom: 48px;">
                    <thead>
                      <tr>
                        <th style="width: 20%; border: 1px solid #000; padding: 8px; background-color: #f3f4f6; font-weight: bold;">HEAD OF EXPENDITURE</th>
                        <th style="width: 25%; border: 1px solid #000; padding: 8px; background-color: #f3f4f6; font-weight: bold;">Expenditure of the previous Academic Year</th>
                        <th style="width: 20%; border: 1px solid #000; padding: 8px; background-color: #f3f4f6; font-weight: bold;">Allowed</th>
                        <th style="width: 35%; border: 1px solid #000; padding: 8px; background-color: #f3f4f6; font-weight: bold;">
                          <div class="break-words">If not allowed/reduced-Reason</div>
                        </th>
                      </tr>
                    </thead>
                    <tbody>
                      <tr>
                        <td style="border: 1px solid #000; padding: 8px;">Principal</td>
                        <td style="border: 1px solid #000; padding: 8px; text-align: center;">${allocateFormResponse.account1aPrincipalPreviousExpenditure || 0}</td>
                        <td style="border: 1px solid #000; padding: 8px; text-align: center;">${allocateFormResponse.account1aPrincipalAllowed || 0}</td>
                        <td style="border: 1px solid #000; padding: 8px;">
                          <div class="break-words whitespace-normal">${allocateFormResponse.account1aPrincipalReason || ''}</div>
                        </td>
                      </tr>
                      <tr>
                        <td style="border: 1px solid #000; padding: 8px;">Teaching staff</td>
                        <td style="border: 1px solid #000; padding: 8px; text-align: center;">${allocateFormResponse.account1aTeachingStaffPreviousExpenditure || 0}</td>
                        <td style="border: 1px solid #000; padding: 8px; text-align: center;">${allocateFormResponse.account1aTeachingStaffAllowed || 0}</td>
                        <td style="border: 1px solid #000; padding: 8px;">
                          <div class="break-words whitespace-normal">${allocateFormResponse.account1aTeachingStaffReason || ''}</div>
                        </td>
                      </tr>
                      <tr>
                        <td style="border: 1px solid #000; padding: 8px;">Non-teaching staff</td>
                        <td style="border: 1px solid #000; padding: 8px; text-align: center;">${allocateFormResponse.account1aNonTeachingStaffPreviousExpenditure || 0}</td>
                        <td style="border: 1px solid #000; padding: 8px; text-align: center;">${allocateFormResponse.account1aNonTeachingStaffAllowed || 0}</td>
                        <td style="border: 1px solid #000; padding: 8px;">
                          <div class="break-words whitespace-normal">${allocateFormResponse.account1aNonTeachingStaffReason || ''}</div>
                        </td>
                      </tr>
                      <tr>
                        <td style="border: 1px solid #000; padding: 8px;">E.P.F. Contribution</td>
                        <td style="border: 1px solid #000; padding: 8px; text-align: center;">${allocateFormResponse.account1aEpfPreviousExpenditure || 0}</td>
                        <td style="border: 1px solid #000; padding: 8px; text-align: center;">${allocateFormResponse.account1aEpfAllowed || 0}</td>
                        <td style="border: 1px solid #000; padding: 8px;">
                          <div class="break-words whitespace-normal">${allocateFormResponse.account1aEpfReason || ''}</div>
                        </td>
                      </tr>
                      <tr>
                        <td style="border: 1px solid #000; padding: 8px;">E.S.I</td>
                        <td style="border: 1px solid #000; padding: 8px; text-align: center;">${allocateFormResponse.account1aEsiPreviousExpenditure || 0}</td>
                        <td style="border: 1px solid #000; padding: 8px; text-align: center;">${allocateFormResponse.account1aEsiAllowed || 0}</td>
                        <td style="border: 1px solid #000; padding: 8px;">
                          <div class="break-words whitespace-normal">${allocateFormResponse.account1aEsiReason || ''}</div>
                        </td>
                      </tr>
                      <tr>
                        <td style="border: 1px solid #000; padding: 8px;">Earned Leave</td>
                        <td style="border: 1px solid #000; padding: 8px; text-align: center;">${allocateFormResponse.account1aEarnedLeavePreviousExpenditure || 0}</td>
                        <td style="border: 1px solid #000; padding: 8px; text-align: center;">${allocateFormResponse.account1aEarnedLeaveAllowed || 0}</td>
                        <td style="border: 1px solid #000; padding: 8px;">
                          <div class="break-words whitespace-normal">${allocateFormResponse.account1aEarnedLeaveReason || ''}</div>
                        </td>
                      </tr>
                      <tr>
                        <td style="border: 1px solid #000; padding: 8px;">Gratuity</td>
                        <td style="border: 1px solid #000; padding: 8px; text-align: center;">${allocateFormResponse.account1aGratuityExpenditure || 0}</td>
                        <td style="border: 1px solid #000; padding: 8px; text-align: center;">${allocateFormResponse.account1aGratuityAllowed || 0}</td>
                        <td style="border: 1px solid #000; padding: 8px;">
                          <div class="break-words whitespace-normal">${allocateFormResponse.account1aGratuityReason || ''}</div>
                        </td>
                      </tr>
                      <tr>
                        <td style="border: 1px solid #000; padding: 8px;">Pension</td>
                        <td style="border: 1px solid #000; padding: 8px; text-align: center;">${allocateFormResponse.account1aPensionExpenditure || 0}</td>
                        <td style="border: 1px solid #000; padding: 8px; text-align: center;">${allocateFormResponse.account1aPensionAllowed || 0}</td>
                        <td style="border: 1px solid #000; padding: 8px;">
                          <div class="break-words whitespace-normal">${allocateFormResponse.account1aPensionReason || ''}</div>
                        </td>
                      </tr>
                      <tr>
                        <td style="border: 1px solid #000; padding: 8px;">Retirement Purse</td>
                        <td style="border: 1px solid #000; padding: 8px; text-align: center;">${allocateFormResponse.account1aRetirementPurseExpenditure || 0}</td>
                        <td style="border: 1px solid #000; padding: 8px; text-align: center;">${allocateFormResponse.account1aRetirementPurseAllowed || 0}</td>
                        <td style="border: 1px solid #000; padding: 8px;">
                          <div class="break-words whitespace-normal">${allocateFormResponse.account1aRetirementPurseReason || ''}</div>
                        </td>
                      </tr>
                      <tr>
                        <td style="border: 1px solid #000; padding: 8px; font-weight: bold;">Total</td>
                        <td style="border: 1px solid #000; padding: 8px; text-align: center; font-weight: bold;">${allocateFormResponse.account1aTotalExpenditure || 0}</td>
                        <td style="border: 1px solid #000; padding: 8px; text-align: center; font-weight: bold;">${allocateFormResponse.account1aTotalAllowed || 0}</td>
                        <td style="border: 1px solid #000; padding: 8px;"></td>
                      </tr>
                    </tbody>
                  </table>
                </div>
              </div>
            </div>
            
            <div class="page-break"></div>
            
            <!-- Second Page - Account 1 Part B -->
            <div class="mb-48" style="margin-bottom: 48px;">
              <div style="text-align: right; margin-bottom: 10px;">
                <p style="margin: 0;">School Code: ${schoolDetails.code}</p>
              </div>
              <h4 class="font-semibold mb-4" style="font-size: 14px; font-weight: 600; margin-bottom: 16px;">B. Other Schemes and Benefits for the Staff</h4>
              <div class="overflow-x-auto">
                <table class="w-full border-collapse border mb-32" style="width: 100%; border-collapse: collapse; margin-bottom: 32px;">
                  <thead>
                    <tr>
                      <th style="width: 20%; border: 1px solid #000; padding: 8px; background-color: #f3f4f6; font-weight: bold;">HEAD OF EXPENDITURE</th>
                      <th style="width: 25%; border: 1px solid #000; padding: 8px; background-color: #f3f4f6; font-weight: bold;">Expenditure of the previous Academic Year</th>
                      <th style="width: 20%; border: 1px solid #000; padding: 8px; background-color: #f3f4f6; font-weight: bold;">Allowed</th>
                      <th style="width: 35%; border: 1px solid #000; padding: 8px; background-color: #f3f4f6; font-weight: bold;">
                        <div class="break-words">If not allowed/reduced-Reason</div>
                      </th>
                    </tr>
                  </thead>
                  <tbody>
                    <tr>
                      <td style="border: 1px solid #000; padding: 8px;">Management Contribution to LIC/(Medical Insurance)</td>
                      <td style="border: 1px solid #000; padding: 8px; text-align: center;">${allocateFormResponse.account1bLicExpenditure || 0}</td>
                      <td style="border: 1px solid #000; padding: 8px; text-align: center;">${allocateFormResponse.account1bLicAllowed || 0}</td>
                      <td style="border: 1px solid #000; padding: 8px;">
                        <div class="break-words whitespace-normal">${allocateFormResponse.account1bLicReason || ''}</div>
                      </td>
                    </tr>
                    <tr>
                      <td style="border: 1px solid #000; padding: 8px;">Staff Uniform</td>
                      <td style="border: 1px solid #000; padding: 8px; text-align: center;">${allocateFormResponse.account1bStaffUniformExpenditure || 0}</td>
                      <td style="border: 1px solid #000; padding: 8px; text-align: center;">${allocateFormResponse.account1bStaffUniformAllowed || 0}</td>
                      <td style="border: 1px solid #000; padding: 8px;">
                        <div class="break-words whitespace-normal">${allocateFormResponse.account1bStaffUniformReason || ''}</div>
                      </td>
                    </tr>
                    <tr>
                      <td style="border: 1px solid #000; padding: 8px;">Incentive for Good Results</td>
                      <td style="border: 1px solid #000; padding: 8px; text-align: center;">${allocateFormResponse.account1bIncentiveExpenditure || 0}</td>
                      <td style="border: 1px solid #000; padding: 8px; text-align: center;">${allocateFormResponse.account1bIncentiveAllowed || 0}</td>
                      <td style="border: 1px solid #000; padding: 8px;">
                        <div class="break-words whitespace-normal">${allocateFormResponse.account1bIncentiveReason || ''}</div>
                      </td>
                    </tr>
                    <tr>
                      <td style="border: 1px solid #000; padding: 8px;">Occasional Festival Gifts</td>
                      <td style="border: 1px solid #000; padding: 8px; text-align: center;">${allocateFormResponse.account1bGiftsExpenditure || 0}</td>
                      <td style="border: 1px solid #000; padding: 8px; text-align: center;">${allocateFormResponse.account1bGiftsAllowed || 0}</td>
                      <td style="border: 1px solid #000; padding: 8px;">
                        <div class="break-words whitespace-normal">${allocateFormResponse.account1bGiftsReason || ''}</div>
                      </td>
                    </tr>
                    <tr>
                      <td style="border: 1px solid #000; padding: 8px; font-weight: bold;">Total</td>
                      <td style="border: 1px solid #000; padding: 8px; text-align: center; font-weight: bold;">${allocateFormResponse.account1bTotalExpenditure || 0}</td>
                      <td style="border: 1px solid #000; padding: 8px; text-align: center; font-weight: bold;">${allocateFormResponse.account1bTotalAllowed || 0}</td>
                      <td style="border: 1px solid #000; padding: 8px;"></td>
                    </tr>
                  </tbody>
                </table>
              </div>
            </div>
            
            <div class="page-break"></div>
            
            <!-- Account 2 Format -->
            <div class="section-break">
              <div style="text-align: right; margin-bottom: 10px;">
                <p style="margin: 0;">School Code: ${schoolDetails.code}</p>
              </div>
              
              <div class="mb-8">
                <h2 class="text-center font-bold mb-6" style="font-size: 18px; text-align: center; font-weight: bold; margin-bottom: 24px;">Account (PART-II)</h2>
                <h3 class="text-center mb-4" style="font-size: 16px; text-align: center; margin-bottom: 16px;">Administrative & Academic Expenses</h3>
                
                <div class="overflow-x-auto">
                  <table class="w-full border-collapse border mb-32" style="width: 100%; border-collapse: collapse; margin-bottom: 32px;">
                    <thead>
                      <tr>
                        <th style="width: 20%; border: 1px solid #000; padding: 8px; background-color: #f3f4f6; font-weight: bold;">HEAD OF EXPENDITURE</th>
                        <th style="width: 25%; border: 1px solid #000; padding: 8px; background-color: #f3f4f6; font-weight: bold;">Expenditure of the previous Academic Year</th>
                        <th style="width: 20%; border: 1px solid #000; padding: 8px; background-color: #f3f4f6; font-weight: bold;">Allowed</th>
                        <th style="width: 35%; border: 1px solid #000; padding: 8px; background-color: #f3f4f6; font-weight: bold;">
                          <div class="break-words">If not allowed/reduced-Reason</div>
                        </th>
                      </tr>
                    </thead>
                    <tbody>
                      <tr>
                        <td style="border: 1px solid #000; padding: 8px;">Electricity Charges</td>
                        <td style="border: 1px solid #000; padding: 8px; text-align: center;">${allocateFormResponse.account2ElectricityChargesExpenditure || 0}</td>
                        <td style="border: 1px solid #000; padding: 8px; text-align: center;">${allocateFormResponse.account2ElectricityChargesAllowed || 0}</td>
                        <td style="border: 1px solid #000; padding: 8px;">
                          <div class="break-words whitespace-normal">${allocateFormResponse.account2ElectricityChargesReason || ''}</div>
                        </td>
                      </tr>
                      <!-- Additional rows for Account 2 would go here... -->
                      <tr>
                        <td style="border: 1px solid #000; padding: 8px; font-weight: bold;">Total</td>
                        <td style="border: 1px solid #000; padding: 8px; text-align: center; font-weight: bold;">${allocateFormResponse.account2TotalExpenditure || 0}</td>
                        <td style="border: 1px solid #000; padding: 8px; text-align: center; font-weight: bold;">${allocateFormResponse.account2TotalAllowed || 0}</td>
                        <td style="border: 1px solid #000; padding: 8px;"></td>
                      </tr>
                    </tbody>
                  </table>
                </div>
              </div>
            </div>
            
            <!-- Continue with Account 3-7 formats in similar pattern -->
            <!-- Each account would be added with appropriate page breaks -->
            
            <!-- Signature Section at the end -->
            <div style="margin-top: 40px; text-align: center;">
              <div style="display: inline-block; width: 100%; margin-top: 60px;">
                <div style="margin: 0 auto; border-top: 1px solid #000; padding-top: 10px; width: 80%;">
                  <p style="margin: 0; font-weight: bold;">Mr. Justice R.Balasubramanian</p>
                  <p style="margin: 0;">Chairman</p>
                </div>
              </div>
              
              <div style="display: flex; justify-content: space-between; margin-top: 60px;">
                <div style="width: 45%;">
                  <div style="margin: 0 auto; border-top: 1px solid #000; padding-top: 10px; width: 80%;">
                    <p style="margin: 0;">Deputy Secretary to Government</p>
                    <p style="margin: 0;">School Education Department</p>
                    <p style="margin: 0; font-weight: bold;">Member - Secretary</p>
                  </div>
                </div>
                <div style="width: 45%;">
                  <div style="margin: 0 auto; border-top: 1px solid #000; padding-top: 10px; width: 80%;">
                    <p style="margin: 0;">Director of Matriculation Schools</p>
                    <p style="margin: 0; font-weight: bold;">Member</p>
                  </div>
                </div>
              </div>
              
              <div style="display: flex; justify-content: space-between; margin-top: 60px;">
                <div style="width: 45%;">
                  <div style="margin: 0 auto; border-top: 1px solid #000; padding-top: 10px; width: 80%;">
                    <p style="margin: 0;">Director of Elementary Education</p>
                    <p style="margin: 0; font-weight: bold;">Member</p>
                  </div>
                </div>
                <div style="width: 45%;">
                  <div style="margin: 0 auto; border-top: 1px solid #000; padding-top: 10px; width: 80%;">
                    <p style="margin: 0;">Joint Chief Engineer(Buildings)</p>
                    <p style="margin: 0;">Public Works Department</p>
                    <p style="margin: 0; font-weight: bold;">Member</p>
                  </div>
                </div>
              </div>
            </div>
            
          </div>
        </div>
      </body>
      </html>
    `;

    // Create directory for PDFs if it doesn't exist
    const uploadDir = path.join(__dirname, '..', '..', '..', 'uploads', 'pdfs');
    if (!fs.existsSync(uploadDir)) {
      fs.mkdirSync(uploadDir, { recursive: true });
    }

    // Generate a unique filename
    const filename = `objection_format_${feeformId}_${Date.now()}.pdf`;
    const outputPath = path.join(uploadDir, filename);

    // Launch puppeteer
    browser = await puppeteer.launch({
      headless: true,
      args: ['--no-sandbox', '--disable-setuid-sandbox']
    });
    
    const page = await browser.newPage();
    await page.setContent(pdfContent, { 
      waitUntil: 'networkidle0' 
    });
    
    // Generate PDF
    await page.pdf({
      path: outputPath,
      format: 'A4',
      printBackground: true,
      margin: {
        top: '10mm',
        right: '10mm',
        bottom: '10mm',
        left: '10mm'
      }
    });
    
    // Close the browser
    await browser.close();
    browser = null;

    // Return the PDF file path in the response
    const pdfUrl = `/uploads/pdfs/${filename}`;
    
    successRes(res, { 
      pdfUrl,
      message: 'Objection PDF generated successfully'
    }, SUCCESS.CREATED);
    
  } catch (error) {
    console.error('Error generating objection PDF:', error);
    const message = error.message ? error.message : ERRORS.GENERIC;
    errorRes(res, error, message, file);
  } finally {
    // Ensure browser is closed even if there's an error
    if (browser) {
      await browser.close();
    }
  }
};