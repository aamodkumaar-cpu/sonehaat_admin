const express = require("express");
const { sendResponse } = require("../utils/common");
require("dotenv").config();
const NLevelCategory = require("../model/nLevelCategory.Schema");
const nLevelCategoryController = express.Router();
require("dotenv").config();
const cloudinary = require("../utils/cloudinary");
const upload = require("../utils/multer");
const SubCategory = require("../model/subCategory.Schema");
const Product = require("../model/product.Schema")
const { sendNotification } = require("../utils/sendNotification");

nLevelCategoryController.post(
  "/create",
  upload.single("image"),
  async (req, res) => {
    try {
      // Start with request body
      let obj = { ...req.body };

      // Convert empty string parent to null (for root categories)
      if (!obj.parent || obj.parent === "") {
        obj.parent = null;
      }

      // If image is uploaded, replace with URL
      if (req.file) {
        const image = await cloudinary.uploader.upload(req.file.path);
        obj.image = image.url;
      }

      const nLevelCategoryCreated = await NLevelCategory.create(obj);

      sendResponse(res, 200, "Success", {
        message: "N Level Category created successfully!",
        data: nLevelCategoryCreated,
        statusCode: 200,
      });
    } catch (error) {
      console.error(error);
      sendResponse(res, 500, "Failed", {
        message: error.message || "Internal server error",
      });
    }
  }
);

nLevelCategoryController.get("/:id", async (req, res) => {
  try {
    const { id } = req.params;
    // Recursive function to build hierarchy
    const buildHierarchy = async (parentId, subCategoryId) => {
      const categories = await NLevelCategory.find({
        parent: parentId || null,
        subCategoryId: subCategoryId,
      });

      const result = [];
      for (let category of categories) {
        const children = await buildHierarchy(category._id, subCategoryId);
        result.push({
          _id: category._id,
          name: category.name,
          image: category.image,
          status: category.status,
          parent: category.parent,
          subCategoryId: category.subCategoryId,
          children,
        });
      }
      return result;
    };

    // Start with root categories (parent == null) under given subCategoryId
    const categoryTree = await buildHierarchy(null, id);

    sendResponse(res, 200, "Success", {
      message: "N Level Category list retrieved successfully!",
      data: categoryTree,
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
nLevelCategoryController.get("/details-with-products/:id", async (req, res) => {
  try {
    const { id } = req.params;
    const categoryChild = await NLevelCategory.find({parent:id});
    const productList = await Product.find({nLevelCategoryId:id})
    sendResponse(res, 200, "Success", {
      message: "N Level Category list retrieved successfully!",
      data: {categoryChild, productList},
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

nLevelCategoryController.put(
  "/update/:id",
  upload.single("image"),
  async (req, res) => {
    try {
      const { id } = req.params;
      const updates = { ...req.body };

      if (!updates.parent || updates.parent === "") {
        updates.parent = null;
      }

      if (req.file) {
        const image = await cloudinary.uploader.upload(req.file.path);
        updates.image = image.url;
      }

      const updated = await NLevelCategory.findByIdAndUpdate(id, updates, {
        new: true,
      });

      if (!updated) {
        return sendResponse(res, 404, "Failed", {
          message: "Category not found",
          statusCode: 404,
        });
      }

      sendResponse(res, 200, "Success", {
        message: "N Level Category updated successfully!",
        data: updated,
        statusCode: 200,
      });
    } catch (error) {
      console.error(error);
      sendResponse(res, 500, "Failed", {
        message: error.message || "Internal server error",
        statusCode: 500,
      });
    }
  }
);

nLevelCategoryController.delete("/delete/:id", async (req, res) => {
  try {
    const { id } = req.params;

    const deleteRecursive = async (catId) => {
      const children = await NLevelCategory.find({ parent: catId });
      for (const child of children) {
        await deleteRecursive(child._id);
      }
      await NLevelCategory.findByIdAndDelete(catId);
    };

    const category = await NLevelCategory.findById(id);
    if (!category) {
      return sendResponse(res, 404, "Failed", {
        message: "Category not found",
        statusCode: 404,
      });
    }

    await deleteRecursive(id);

    sendResponse(res, 200, "Success", {
      message: "N Level Category deleted successfully!",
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


module.exports = nLevelCategoryController;