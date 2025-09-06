// src/controllers/pdf/pdf.controller.js
const puppeteer = require('puppeteer');
const path = require('path');
const fs = require('fs');
const db = require("../../../utils/sequelize.db");
const { successRes, errorRes } = require("../../middlewares/response.middleware");
const { SUCCESS, ERRORS } = require("../../helpers/index.helper");

let file = "pdf.controller";

exports.generateApprovalPDF = async (req, res) => {
  let browser = null;
  try {
    console.log('Generating approval PDF');
    const { feeformId, allocatedTo, date } = req.body;
    
    if (!feeformId) {
      throw new Error('Missing required field: feeformId');
    }
    
    // Fetch school details and student strength
    const strengthResponse = await db.feeform.findOne({
      where: { id: feeformId }
    });
    
    if (!strengthResponse) {
      throw new Error('Fee form not found');
    }
    
    // Fetch fee data
    const feeResponse = await db.allocateform.findOne({
      where: { 
        feeformId: feeformId,
        allocatedTo: allocatedTo || (req.user ? req.user.id : null)
      }
    });
    
    if (!feeResponse) {
      throw new Error('Allocated form data not found');
    }
    
    // Process the data
    const schoolDetails = {
      code: strengthResponse.feeformSchoolId || '',
      name: strengthResponse.schoolName || '',
      address: strengthResponse.address || ''
    };
    
    // Parse the JSON string for student strength data
    let strengthData = {};
    if (strengthResponse.studentStrengthIndividual) {
      try {
        // Handle both object and string formats
        if (typeof strengthResponse.studentStrengthIndividual === 'object') {
          strengthData = strengthResponse.studentStrengthIndividual;
        } else {
          strengthData = JSON.parse(strengthResponse.studentStrengthIndividual);
        }
        
        // Log the parsed data for debugging
        console.log('Parsed strengthData:', strengthData);
      } catch (error) {
        console.error('Error processing studentStrengthIndividual:', error);
      }
    }
    
    // Create fee structure objects with correct field mapping and proper zero handling
    const feeStructure2024 = {
      'LKG': { 
        strength: strengthData.hasOwnProperty('lkg') ? String(strengthData.lkg) : '', 
        fee: feeResponse.currentYearLkgFee?.toString() || '' 
      },
      'UKG': { 
        strength: strengthData.hasOwnProperty('ukg') ? String(strengthData.ukg) : '', 
        fee: feeResponse.currentYearUkgFee?.toString() || '' 
      },
      'I': { 
        strength: strengthData.hasOwnProperty('one') ? String(strengthData.one) : '', 
        fee: feeResponse.currentYearFirstFee?.toString() || '' 
      },
      'II': { 
        strength: strengthData.hasOwnProperty('two') ? String(strengthData.two) : '', 
        fee: feeResponse.currentYearSecondFee?.toString() || '' 
      },
      'III': { 
        strength: strengthData.hasOwnProperty('three') ? String(strengthData.three) : '', 
        fee: feeResponse.currentYearThirdFee?.toString() || '' 
      },
      'IV': { 
        strength: strengthData.hasOwnProperty('four') ? String(strengthData.four) : '', 
        fee: feeResponse.currentYearFourFee?.toString() || '' 
      },
      'V': { 
        strength: strengthData.hasOwnProperty('five') ? String(strengthData.five) : '', 
        fee: feeResponse.currentYearFiveFee?.toString() || '' 
      },
      'VI': { 
        strength: strengthData.hasOwnProperty('six') ? String(strengthData.six) : '', 
        fee: feeResponse.currentYearSixFee?.toString() || '' 
      },
      'VII': { 
        strength: strengthData.hasOwnProperty('seven') ? String(strengthData.seven) : '', 
        fee: feeResponse.currentYearSevenFee?.toString() || '' 
      },
      'VIII': { 
        strength: strengthData.hasOwnProperty('eight') ? String(strengthData.eight) : '', 
        fee: feeResponse.currentYearEightFee?.toString() || '' 
      },
      'IX': { 
        strength: strengthData.hasOwnProperty('nine') ? String(strengthData.nine) : '', 
        fee: feeResponse.currentYearNineFee?.toString() || '' 
      },
      'X': { 
        strength: strengthData.hasOwnProperty('ten') ? String(strengthData.ten) : '', 
        fee: feeResponse.currentYearTenFee?.toString() || '' 
      },
      'XI': { 
        strength: strengthData.hasOwnProperty('eleven') ? String(strengthData.eleven) : '', 
        fee: feeResponse.currentYearElevenFee?.toString() || '' 
      },
      'XII': { 
        strength: strengthData.hasOwnProperty('twelve') ? String(strengthData.twelve) : '', 
        fee: feeResponse.currentYearTwelveFee?.toString() || '' 
      }
    };

    const futureFees = {
      'LKG': {
        fee2025: feeResponse.futureYear1LkgFee?.toString() || '',
        fee2026: feeResponse.futureYear2LkgFee?.toString() || ''
      },
      'UKG': {
        fee2025: feeResponse.futureYear1UkgFee?.toString() || '',
        fee2026: feeResponse.futureYear2UkgFee?.toString() || ''
      },
      'I': {
        fee2025: feeResponse.futureYear1FirstFee?.toString() || '',
        fee2026: feeResponse.futureYear2FirstFee?.toString() || ''
      },
      'II': {
        fee2025: feeResponse.futureYear1SecondFee?.toString() || '',
        fee2026: feeResponse.futureYear2SecondFee?.toString() || ''
      },
      'III': {
        fee2025: feeResponse.futureYear1ThirdFee?.toString() || '',
        fee2026: feeResponse.futureYear2ThirdFee?.toString() || ''
      },
      'IV': {
        fee2025: feeResponse.futureYear1FourFee?.toString() || '',
        fee2026: feeResponse.futureYear2FourFee?.toString() || ''
      },
      'V': {
        fee2025: feeResponse.futureYear1FiveFee?.toString() || '',
        fee2026: feeResponse.futureYear2FiveFee?.toString() || ''
      },
      'VI': {
        fee2025: feeResponse.futureYear1SixFee?.toString() || '',
        fee2026: feeResponse.futureYear2SixFee?.toString() || ''
      },
      'VII': {
        fee2025: feeResponse.futureYear1SevenFee?.toString() || '',
        fee2026: feeResponse.futureYear2SevenFee?.toString() || ''
      },
      'VIII': {
        fee2025: feeResponse.futureYear1EightFee?.toString() || '',
        fee2026: feeResponse.futureYear2EightFee?.toString() || ''
      },
      'IX': {
        fee2025: feeResponse.futureYear1NineFee?.toString() || '',
        fee2026: feeResponse.futureYear2NineFee?.toString() || ''
      },
      'X': {
        fee2025: feeResponse.futureYear1TenFee?.toString() || '',
        fee2026: feeResponse.futureYear2TenFee?.toString() || ''
      },
      'XI': {
        fee2025: feeResponse.futureYear1ElevenFee?.toString() || '',
        fee2026: feeResponse.futureYear2ElevenFee?.toString() || ''
      },
      'XII': {
        fee2025: feeResponse.futureYear1TwelveFee?.toString() || '',
        fee2026: feeResponse.futureYear2TwelveFee?.toString() || ''
      }
    };

    // Create HTML content for the PDF - matching the React frontend component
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
          table {
            width: 100%;
            border-collapse: collapse;
            margin-bottom: 20px;
          }
          th, td {
            border: 1px solid #000;
            padding: 8px;
            text-align: center;
          }
          th {
            background-color: #f3f4f6;
          }
          .signature-section {
            margin-top: 60px;
            text-align: center;
          }
          .signature-container {
            display: inline-block;
            width: 45%;
            margin: 10px;
            vertical-align: top;
          }
          .signature-line {
            border-top: 1px solid #000;
            padding-top: 10px;
            margin: 0 auto;
            width: 80%;
          }
        </style>
      </head>
      <body>
        <div style="padding: 20px; max-width: 800px; margin: 0 auto; font-family: Arial, sans-serif;">
          <div style="text-align: right; margin-bottom: 10px;">
            <p style="margin: 0;">School Code: ${schoolDetails.code}</p>
         
          </div>
   
          <div style="margin-bottom: 20px;">
   
          </div>
   
          <div style="margin-bottom: 30px;">
            <div style="text-align: center;">
              <h1 style="margin: 0 0 10px 0; font-size: 18px;">PROCEEDINGS OF THE TAMIL NADU PRIVATE SCHOOLS</h1>
              <h2 style="margin: 0 0 10px 0; font-size: 18px;">FEE DETERMINATION COMMITTEE</h2>
              <p style="margin: 0 0 10px 0;">Dated: ${date || ''}</p>
            </div>
            <div style="text-align: left;">
              <p style="white-space: pre-wrap; margin: 0;">${schoolDetails.name}</p>
              <p style="white-space: pre-wrap; margin: 0;">${schoolDetails.address}</p>
            </div>
          </div>
   
          <div style="margin-bottom: 220px;">
            <h2 style="text-align: center; margin-bottom: 110px; font-size: 25px;">ORDER</h2>
            <p style="text-align: justify; margin-bottom: 10px;font-size: 20px;">1. In the Judgement reported in 2010(4) CTC 353, it is held in Paragraph 20(b) and (c) as follows:</p>
            <div style="margin-left: 20px;">
              <p style="text-align: justify; margin-bottom: 10px;font-size: 20px;">(b) "After the receipt of the proposal from the concerned Institution, the Committee has to verify as to whether the fee proposed by the Private School is Justified and it does not amount to profiteering or charging of exorbitant fee"</p>
              <p style="text-align: justify; margin-bottom: 10px;font-size: 20px;">(c) "In case the Committee is of the view that the fee structure proposed by the institution appears to be correct, taking note of the various facilities provided and that there was no profiteering or collection of exorbitant fee under the guise of capitation fee, it has to approve the fee structure"</p>
            </div>
            
            <p style="text-align: justify;font-size: 20px;">2. The Committee examined the application along with the records submitted with due care and caution. On such examination the Committee is satisfied that the fee structure submitted by the school does not amount to profiteering or charging exorbitant fee. Therefore the committee is approving and determining the fee structure as proposed by the school</p>
          </div>
   
          <div style="margin-bottom: 450px;">
            <div style="text-align: right; margin-bottom: 10px;">
              <p style="margin: 0;">School Code: ${schoolDetails.code}</p>
            </div>
            <h3 style="margin-bottom: 15px; font-size: 16px;">Fee structure for 2025-26 (Approval)</h3>
            
            <table style="width: 100%; border-collapse: collapse; margin-bottom: 370px;">
              <tr style="background-color: #f3f4f6;">
                <th style="border: 1px solid #000; padding: 8px; text-align: center;">Class</th>
                <th style="border: 1px solid #000; padding: 8px; text-align: center;">Student strength</th>
                <th style="border: 1px solid #000; padding: 8px; text-align: center;">Annual Fee (Rs.)</th>
              </tr>
              ${Object.entries(feeStructure2024).map(([className, values]) => `
                <tr>
                  <td style="border: 1px solid #000; padding: 8px; text-align: center;">${className}</td>
                  <td style="border: 1px solid #000; padding: 8px; text-align: center;">${values.strength}</td>
                  <td style="border: 1px solid #000; padding: 8px; text-align: center;">${values.fee}</td>
                </tr>
              `).join('')}
            </table>
            <div style="text-align: right; margin-bottom: 10px;">
              <p style="margin: 0;">School Code: ${schoolDetails.code}</p>
            </div>
   
            <h3 style="margin-bottom: 15px; font-size: 16px;">Fee Structure for 2025-26 & 2026-27</h3>
            <table style="width: 100%; border-collapse: collapse; margin-bottom: 20px;">
              <tr style="background-color: #f3f4f6;">
                <th style="border: 1px solid #000; padding: 8px; text-align: center;">Class</th>
                <th style="border: 1px solid #000; padding: 8px; text-align: center;">2025-26 Fees (Rs.)</th>
                <th style="border: 1px solid #000; padding: 8px; text-align: center;">2026-27 Fees (Rs.)</th>
              </tr>
              ${Object.entries(futureFees).map(([className, values]) => `
                <tr>
                  <td style="border: 1px solid #000; padding: 8px; text-align: center;">${className}</td>
                  <td style="border: 1px solid #000; padding: 8px; text-align: center;">${values.fee2025}</td>
                  <td style="border: 1px solid #000; padding: 8px; text-align: center;">${values.fee2026}</td>
                </tr>
              `).join('')}
            </table>
          </div>
          
   
          <div style="margin-bottom: 2px; page-break-inside: avoid;">
          
            <p style="text-align: justify; margin-bottom: 80px;">
              3. The School in question is directed to have this order affixed on the notice board of 
              the school for the information of the students and parents etc.,
            </p>
   
            <div style="page-break-inside: avoid; margin-top: 10px; text-align: center;">
              <div style="padding-top: 12px; margin: 0 auto; width: 300px;">
                <div style="border-top: 1px solid #000; padding-top: 12px;">
                  <p style="margin: 0; font-size: 14px;font-weight: bold;">Mr. Justice R.Balasubramanian</p>
                  <p style="margin: 0; font-size: 14px;">Chairman</p>
                </div>
              </div>

              <div style="display: grid; grid-template-columns: 1fr 1fr; gap: 60px; margin-top: 80px;">
                <div>
                  <div style="padding-top: 12px; width: 250px; margin: 0 auto;">
                    <div style="border-top: 1px solid #000; padding-top: 12px;">
                      <p style="margin: 0; font-size: 14px;">Deputy Secretary to Government</p>
                      <p style="margin: 0; font-size: 14px;">School Education Department</p>
                      <p style="margin: 0; font-size: 14px; font-weight: bold;">Member - Secretary</p>
                    </div>
                  </div>
                </div>
                <div>
                  <div style="padding-top: 12px; width: 250px; margin: 0 auto;">
                    <div style="border-top: 1px solid #000; padding-top: 12px;">
                      <p style="margin: 0; font-size: 14px;">Director of Matriculation Schools</p>
                      <p style="margin: 0; font-size: 14px; font-weight: bold;">Member</p>
                    </div>
                  </div>
                </div>
              </div>

              <div style="display: grid; grid-template-columns: 1fr 1fr; gap: 60px; margin-top: 80px;">
                <div>
                  <div style="padding-top: 12px; width: 250px; margin: 0 auto;">
                    <div style="border-top: 1px solid #000; padding-top: 12px;">
                      <p style="margin: 0; font-size: 14px;">Director of Elementary Education</p>
                      <p style="margin: 0; font-size: 14px; font-weight: bold;">Member</p>
                    </div>
                  </div>
                </div>
                <div>
                  <div style="padding-top: 12px; width: 250px; margin: 0 auto;">
                    <div style="border-top: 1px solid #000; padding-top: 12px;">
                      <p style="margin: 0; font-size: 14px;">Joint Chief Engineer(Buildings)</p>
                      <p style="margin: 0; font-size: 14px;">Public Works Department</p>
                      <p style="margin: 0; font-size: 14px; font-weight: bold;">Member</p>
                    </div>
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
    const filename = `approval_format_${feeformId}_${Date.now()}.pdf`;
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
      message: 'PDF generated successfully'
    }, SUCCESS.CREATED);
    
  } catch (error) {
    console.error('Error generating PDF:', error);
    const message = error.message ? error.message : ERRORS.GENERIC;
    errorRes(res, error, message, file);
  } finally {
    // Ensure browser is closed even if there's an error
    if (browser) {
      await browser.close();
    }
  }
};