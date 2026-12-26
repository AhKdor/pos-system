const Product = require('../model/Product');

//get all
const getAllProduct = async(req,res) =>{
    try{
        const filter = {};

        if (req.query.category) {
            filter.category = req.query.category;
        }

        if (req.query.search) {
            const escapedSearch = req.query.search.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
            filter.$or = [
                { name: { $regex: escapedSearch, $options: 'i' } },
                { code: { $regex: escapedSearch, $options: 'i' } }
            ];
        }

        const products = await Product.find(filter).populate('category', 'name');

        return res.status(200).json({
            status: 'success',
            data:{products}
        });
    }catch(err){
        return res.status(500).json({
            status: 'fail',
            message: err.message
        });
    }
}

//create
const createProduct = async(req,res)=>{
    try{
        const {
            name,
            category,
            code,
            imageUrl,
            costPrice,
            salePrice,
            currentStock,
            note
        } = req.body

        const product = await Product.create({
            name,
            category,
            code,
            imageUrl,
            costPrice,
            salePrice,
            currentStock,
            note
        })

        return res.status(201).json({
            status: 'success',
            data: {product}
        })
    }catch(err){
        return res.status(500).json({
            status: 'fail',
            message: err.message
        })
    }
}

//update
const updateProduct = async(req,res)=>{
    try{
        const update = {}
        update.name = req.body.name
        update.category = req.body.category
        update.code = req.body.code
        update.imageUrl = req.body.imageUrl
        update.costPrice = req.body.costPrice
        update.salePrice = req.body.salePrice
        update.currentStock = req.body.currentStock
        update.note = req.body.note

        const product = await Product.findByIdAndUpdate(req.params.id,update,{
            returnDocument: true,
            runValidators: true
        })

        return res.status(200).json({
            status: 'success',
            data:{product}
        })
    }catch(err){
        return res.status(500).json({
            status: 'fail',
            message: err.message
        })
    }
}

//delete
const deleteProduct = async (req,res) =>{
    try{
        const product = await Product.findByIdAndDelete(req.params.id);

        return res.status(200).json({
            status: 'success',
            message: 'Product deleted!!'
        })
    }catch(err){
        return res.status(500).json({
            status:'fail',
            message: err.message
        })
    }
}

module.exports = {getAllProduct,createProduct,updateProduct,deleteProduct}