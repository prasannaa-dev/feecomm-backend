module.exports = (app) => {
  const value = require("../../controllers/fee-form/fee-form.controller");
  const { joi, cache } = require("../../helpers/index.helper");
  const { jwt, ERRORS, SUCCESS, Op } = require("../../helpers/index.helper");
  const upload = require("../../middlewares/upload")

  app.use(function(req, res, next) {
    res.header(
      "Access-Control-Allow-Headers",
      "x-access-token, Origin, Content-Type, Accept"
    );
    next();
  });

  // Existing routes
  app.post(
    "/formRegister",
    [jwt.verifyToken],
    value.register
  );

  app.get(
    "/getAllForms",
    [jwt.verifyToken],
    value.getAllForms
  )

  app.get(
    "/getAllFormsBySection",
    [jwt.verifyToken],
    value.getAllFormsBySection
  )
// View a single form with complete details
app.get(
  "/viewFormDetails",
  [jwt.verifyToken],
  value.viewFormDetails
)

// Update a form (admin and entry users)
app.put(
  "/updateForm",
  [jwt.verifyToken],
  value.updateForm
)

// Delete a form (admin only)
app.delete(
  "/deleteForm",
  [jwt.verifyToken],
  value.deleteForm
)
  app.put(
    "/allocateFeeForm",
    [jwt.verifyToken],
    value.allocateFeeForm
  )

  app.get(
    "/getPendingForms",
    [jwt.verifyToken],
    value.getPendingForms
  )

  app.get(
    "/getFormById",
    [jwt.verifyToken],
    value.getFormById
  )

  app.get(
    "/getDistricts",
    [jwt.verifyToken],
    value.getDistricts
  )

  app.get(
    "/getSchoolType",
    [jwt.verifyToken],
    value.getSchoolType
  )

  // New routes for filtered data
  app.get(
    "/getFilteredSchools",
    [jwt.verifyToken],
    value.getFilteredSchools
  )

  app.get(
    "/getFormsByDistrict",
    [jwt.verifyToken],
    value.getFormsByDistrict
  )

  app.get(
    "/getFormsBySchoolCategory",
    [jwt.verifyToken],
    value.getFormsBySchoolCategory
  )

  // Existing routes continued
  app.get(
    "/getAllFormsByFilter",
    [jwt.verifyToken],
    value.getAllFormsByFilter
  )

  app.get(
    "/getAllFormsByStatusFeeform",
    [jwt.verifyToken],
    value.getAllFormsByStatusFeeform
  )

  app.get(
    "/getAllFormsByStatusAllocateForm",
    [jwt.verifyToken],
    value.getAllFormsByStatusAllocateForm
  )

  app.get(
    "/getFeeFormByFeeformId",
    [jwt.verifyToken],
    value.getFeeFormByFeeformId
  ) 

  app.get(
    "/allFormsCountAdmin",
    [jwt.verifyToken],
    value.allFormsCountAdmin
  )

  app.get(
    "/allFormsCountSection",
    [jwt.verifyToken],
    value.allFormsCountSection
  )

  app.get(
    "/recentFormsAdmin",
    [jwt.verifyToken],
    value.recentFormsAdmin
  )

  app.get(
    "/recentFormsSection",
    [jwt.verifyToken],
    value.recentFormsSection
  )

  // New routes for edit request functionality
  app.post(
    "/requestFormEdit",
    [jwt.verifyToken],
    value.requestFormEdit
  )

  app.post(
    "/processEditRequest",
    [jwt.verifyToken],
    value.processEditRequest
  )

  app.post(
    "/freezeForm",
    [jwt.verifyToken],
    value.freezeForm
  )

  // New endpoint for unfreezing forms
  app.post(
    "/unfreezeForm",
    [jwt.verifyToken],
    value.unfreezeForm
  )

  app.post(
    "/completeEdit",
    [jwt.verifyToken],
    value.completeEdit
  )

  app.get(
    "/getPendingEditRequests",
    [jwt.verifyToken],
    value.getPendingEditRequests
  )
}