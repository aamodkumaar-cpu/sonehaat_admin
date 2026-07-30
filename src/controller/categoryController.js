const express = require("express");
const { sendResponse } = require("../utils/common");
require("dotenv").config();
const Category = require("../model/category.Schema");
const categoryController = express.Router();
require("dotenv").config();
const cloudinary = require("../utils/cloudinary");
const upload = require("../utils/multer");
const SubCategory = require("../model/subCategory.Schema");
const Product = require("../model/product.Schema")
const { sendNotification } = require("../utils/sendNotification");
const NLevelCategory = require("../model/nLevelCategory.Schema")

categoryController.post("/create", upload.fields([
    { name: "image", maxCount: 1 },
    { name: "coverImage", maxCount: 1 }
  ]),
  async (req, res) => {
    try {
      let imageUrl = "";
      let coverImageUrl = "";

      // Upload 'image' to Cloudinary
      if (req.files?.image?.length) {
        const uploadedImage = await cloudinary.uploader.upload(req.files.image[0].path);
        imageUrl = uploadedImage.secure_url;
      }

      // Upload 'coverImage' to Cloudinary
      if (req.files?.coverImage?.length) {
        const uploadedCoverImage = await cloudinary.uploader.upload(req.files.coverImage[0].path);
        coverImageUrl = uploadedCoverImage.secure_url;
      }

      const obj = {
        ...req.body,
        image: imageUrl,
        coverImage: coverImageUrl
      };

      const CategoryCreated = await Category.create(obj);

      // Send notification
      sendNotification(
        {
          icon: CategoryCreated?.image,
          title: ` has re-uploaded the details`,
          subTitle: ` has re-uploaded the details`,
          notifyUserId: "Admin",
          category: "Driver",
          subCategory: "Profile update",
          notifyUser: "Admin"
        },
        req.io
      );

      sendResponse(res, 200, "Success", {
        message: "Category created successfully!",
        data: CategoryCreated,
        statusCode: 200
      });
    } catch (error) {
      console.error(error);
      sendResponse(res, 500, "Failed", {
        message: error.message || "Internal server error",
        statusCode: 500
      });
    }
  }
);

categoryController.post("/list", async (req, res) => {
  try {
    const {
      searchKey = "",
      status,
      pageNo = 1,
      pageCount = 10,
      sortByField,
      sortByOrder
    } = req.body;
    const query = {};
    if (status) query.status = status;
    if (searchKey) query.name = { $regex: searchKey, $options: "i" };
    const sortField = sortByField || "createdAt";
    const sortOrder = sortByOrder === "asc" ? 1 : -1;
    const sortOption = { [sortField]: sortOrder };
    const categoryList = await Category.find(query)
      .sort(sortOption)
      .limit(parseInt(pageCount))
      .skip(parseInt(pageNo - 1) * parseInt(pageCount));
    const totalCount = await Category.countDocuments({});
    const activeCount = await Category.countDocuments({ status: true });
    sendResponse(res, 200, "Success", {
      message: "Category list retrieved successfully!",
      data: categoryList,
      documentCount: { totalCount, activeCount, inactiveCount: totalCount - activeCount },
      statusCode: 200
    });
  } catch (error) {
    console.error(error);
    sendResponse(res, 500, "Failed", {
      message: error.message || "Internal server error",
      statusCode: 500
    });
  }
});

categoryController.post("/list-with-subcategory", async (req, res) => {
  try {
    // Fetch all categories
    const categoryList = await Category.find();

    // Map through categories and attach subcategories to each
    const categoryWithSubCategories = await Promise.all(
      categoryList.map(async (category) => {
        const subCategories = await SubCategory.find({ categoryId: category._id });
        return {
          ...category.toObject(),
          subCategories
        };
      })
    );

    sendResponse(res, 200, "Success", {
      message: "Category list with subcategories retrieved successfully!",
      data: categoryWithSubCategories,
      statusCode: 200
    });

  } catch (error) {
    console.error(error);
    sendResponse(res, 500, "Failed", {
      message: error.message || "Internal server error",
      statusCode: 500
    });
  }
});



categoryController.get("/product-list/:id", async (req, res) => {
  try {
    const {id} = req.params
    let productList = await Product.find({categoryId:id}) 
    sendResponse(res, 200, "Success", {
      message: "Product list retrieved successfully!",
      data: productList,
      statusCode: 200
    });
  } catch (error) {
    console.error(error);
    sendResponse(res, 500, "Failed", {
      message: error.message || "Internal server error",
      statusCode: 500
    });
  }
});

categoryController.put("/update", upload.fields([
    { name: "image", maxCount: 1 },
    { name: "coverImage", maxCount: 1 }
  ]),
  async (req, res) => {
    try {
      const id = req.body._id;
      const category = await Category.findById(id);

      if (!category) {
        return sendResponse(res, 404, "Failed", {
          message: "Category not found",
          statusCode: 403
        });
      }

      let updatedData = { ...req.body };

      // Handle 'image'
      if (req.files?.image?.length) {
        if (category.image) {
          const publicId = category.image.split("/").pop().split(".")[0];
          await cloudinary.uploader.destroy(publicId);
        }
        const uploadedImage = await cloudinary.uploader.upload(req.files.image[0].path);
        updatedData.image = uploadedImage.secure_url;
      }

      // Handle 'coverImage'
      if (req.files?.coverImage?.length) {
        if (category.coverImage) {
          const publicId = category.coverImage.split("/").pop().split(".")[0];
          await cloudinary.uploader.destroy(publicId);
        }
        const uploadedCoverImage = await cloudinary.uploader.upload(req.files.coverImage[0].path);
        updatedData.coverImage = uploadedCoverImage.secure_url;
      }

      const updatedCategory = await Category.findByIdAndUpdate(id, updatedData, {
        new: true
      });

      sendResponse(res, 200, "Success", {
        message: "Category updated successfully!",
        data: updatedCategory,
        statusCode: 200
      });
    } catch (error) {
      console.error(error);
      sendResponse(res, 500, "Failed", {
        message: error.message || "Internal server error",
        statusCode: 500
      });
    }
  }
);

categoryController.delete("/delete/:id", async (req, res) => {
  try {
    const { id } = req.params;
    const category = await Category.findById(id);
    if (!category) {
      return sendResponse(res, 404, "Failed", {
        message: "Category not found",
      });
    }
    const imageUrl = category.image;
    if (imageUrl) {
      const publicId = imageUrl.split("/").pop().split(".")[0]; // Extract public ID
      // Delete the image from Cloudinary
      await cloudinary.uploader.destroy(publicId, (error, result) => {
        if (error) {
          console.error("Error deleting image from Cloudinary:", error);
        } else {
          console.log("Cloudinary image deletion result:", result);
        }
      });
    }
    await Category.findByIdAndDelete(id);
    sendResponse(res, 200, "Success", {
      message: "Category and associated image deleted successfully!",
    });
  } catch (error) {
    console.error(error);
    sendResponse(res, 500, "Failed", {
      message: error.message || "Internal server error",
    });
  }
});

categoryController.get("/details/:id", async (req, res) => {
  try {
    const { id } = req.params;

    const CategoryDetails = await Category.findOne({ _id: id });
    if (!CategoryDetails) {
      return sendResponse(res, 404, "Failed", {
        message: "Category not found",
        statusCode: 404,
      });
    }

    const SubCategoryList = await SubCategory.find({ categoryId: id });

    // For each subcategory, fetch only root NLevelCategory (parent:null)
    const nLevelBySubCategoryArr = await Promise.all(
      SubCategoryList.map(async (sc) => {
        const roots = await NLevelCategory.find({
          subCategoryId: sc._id,
          parent: null,
        });
        return { subCategoryId: sc._id, nLevelRoots: roots };
      })
    );

    // Option A: attach roots inline with each subcategory
    const SubCategoryListWithRoots = SubCategoryList.map((sc) => {
      const entry = nLevelBySubCategoryArr.find(
        (x) => String(x.subCategoryId) === String(sc._id)
      );
      return {
        ...sc.toObject(),
        nLevelRoots: entry?.nLevelRoots || [],
      };
    });

    // Option B: or provide separate map keyed by subCategoryId (uncomment if preferred)
    // const nLevelBySubCategory = nLevelBySubCategoryArr.reduce((acc, cur) => {
    //   acc[String(cur.subCategoryId)] = cur.nLevelRoots;
    //   return acc;
    // }, {});

    sendResponse(res, 200, "Success", {
      message:
        "Category with subcategories and root N-Level categories retrieved successfully!",
      data: {
        CategoryDetails,
        SubCategoryList: SubCategoryListWithRoots,
        // nLevelBySubCategory, // if you want separate mapping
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


module.exports = categoryController;