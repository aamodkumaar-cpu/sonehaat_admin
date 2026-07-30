const express = require("express");
const { sendResponse } = require("../utils/common");
require("dotenv").config();
const OperationalCity = require("../model/operationalCity.Schema");

const operationalCityController = express.Router();

operationalCityController.post("/create", async (req, res) => {
  try {
    const cityCreated = await OperationalCity.create(req.body);
    sendResponse(res, 200, "Success", {
      message: "Operational City created successfully!",
      data: cityCreated,
      statusCode: 200,
    });
  } catch (error) {
    console.error(error);
    sendResponse(res, 500, "Failed", {
      message: error.message || "Internal server error",
      statusCode: 500,
    });
  }
});


operationalCityController.post("/list", async (req, res) => {
  try {
    const {
      searchKey = "",
      status,
      pageNo = 1,
      pageCount = 10,
      sortByField,
      sortByOrder,
    } = req.body;

    const query = {};
    if (status) query.status = status;
    if (searchKey) query.name = { $regex: searchKey, $options: "i" };

    const sortField = sortByField || "createdAt";
    const sortOrder = sortByOrder === "asc" ? 1 : -1;
    const sortOption = { [sortField]: sortOrder };

    const cityList = await OperationalCity.find(query)
      .sort(sortOption)
      .limit(parseInt(pageCount))
      .skip((parseInt(pageNo) - 1) * parseInt(pageCount));

    const totalCount = await OperationalCity.countDocuments({});
    const activeCount = await OperationalCity.countDocuments({ status: true });

    sendResponse(res, 200, "Success", {
      message: "Operational Cities retrieved successfully!",
      data: cityList,
      documentCount: {
        totalCount,
        activeCount,
        inactiveCount: totalCount - activeCount,
      },
      statusCode: 200,
    });
  } catch (error) {
    console.error(error);
    sendResponse(res, 500, "Failed", {
      message: error.message || "Internal server error",
      statusCode: 500,
    });
  }
});


operationalCityController.put("/update/:id", async (req, res) => {
    try {
      const { id } = req.params;      
  
      const city = await OperationalCity.findById(id);
      if (!city) {
        return sendResponse(res, 404, "Failed", {
          message: "Operational City not found",
          statusCode: 404,
        });
      }
  
      const updatedCity = await OperationalCity.findByIdAndUpdate(
        id,
        req.body,
        { new: true }
      );
  
      sendResponse(res, 200, "Success", {
        message: "Operational City updated successfully!",
        data: updatedCity,
        statusCode: 200,
      });
    } catch (error) {
      console.error(error);
      sendResponse(res, 500, "Failed", {
        message: error.message || "Internal server error",
        statusCode: 500,
      });
    }
  });
  

operationalCityController.delete("/delete/:id", async (req, res) => {
  try {
    const { id } = req.params;
    const city = await OperationalCity.findById(id);
    if (!city) {
      return sendResponse(res, 404, "Failed", {
        message: "Operational City not found",
        statusCode: 404,
      });
    }
    await OperationalCity.findByIdAndDelete(id);
    sendResponse(res, 200, "Success", {
      message: "Operational City deleted successfully!",
      statusCode: 200,
    });
  } catch (error) {
    console.error(error);
    sendResponse(res, 500, "Failed", {
      message: error.message || "Internal server error",
      statusCode: 500,
    });
  }
});

operationalCityController.get("/details/:id", async (req, res) => {
  try {
    const { id } = req.params;
    const cityDetails = await OperationalCity.findById(id);
    sendResponse(res, 200, "Success", {
      message: "Operational City retrieved successfully!",
      data: cityDetails,
      statusCode: 200,
    });
  } catch (error) {
    console.error(error);
    sendResponse(res, 500, "Failed", {
      message: error.message || "Internal server error",
      statusCode: 500,
    });
  }
});

module.exports = operationalCityController;
