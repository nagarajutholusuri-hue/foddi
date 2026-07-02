import { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import api from '../../services/api';
import { Card, CardContent, Button, Dialog, Input, Select, Badge, Table, TableHeader, TableBody, TableRow, TableHead, TableCell } from '../../components/ui';
import {
  Plus, Edit, Trash, RefreshCw, X
} from 'lucide-react';
import toast from 'react-hot-toast';

interface Ingredient {
  id: number;
  name: string;
  unit: string;
}

export default function MenuManagement() {
  const [isOpen, setIsOpen] = useState(false);
  
  // Form states
  const [editingFoodId, setEditingFoodId] = useState<number | null>(null);
  const [name, setName] = useState('');
  const [description, setDescription] = useState('');
  const [categoryId, setCategoryId] = useState('');
  const [price, setPrice] = useState('');
  const [gst, setGst] = useState('5');
  const [discount, setDiscount] = useState('0');
  const [preparationTime, setPreparationTime] = useState('15');
  const [isVeg, setIsVeg] = useState(true);
  const [spicyLevel, setSpicyLevel] = useState('1');
  const [imageUrl, setImageUrl] = useState('');
  
  // Recipe ingredient mapping lists
  const [recipesList, setRecipesList] = useState<{ inventory_id: string; quantity: number }[]>([]);

  // 1. Fetch categories
  const { data: categories, refetch: refetchCategories } = useQuery({
    queryKey: ['admin-categories'],
    queryFn: async () => {
      const res = await api.get('/menu/categories');
      return res.data;
    }
  });

  // 2. Fetch foods
  const { data: foods, refetch: refetchFoods, isLoading } = useQuery({
    queryKey: ['admin-foods'],
    queryFn: async () => {
      const res = await api.get('/menu/foods');
      return res.data;
    }
  });

  // 3. Fetch raw stock items for recipe mapping selection dropdowns
  const { data: inventory } = useQuery<Ingredient[]>({
    queryKey: ['recipe-ingredients'],
    queryFn: async () => {
      const res = await api.get('/inventory');
      return res.data;
    }
  });

  const handleOpenAdd = () => {
    setEditingFoodId(null);
    setName('');
    setDescription('');
    setCategoryId('');
    setPrice('');
    setGst('5');
    setDiscount('0');
    setPreparationTime('15');
    setIsVeg(true);
    setSpicyLevel('1');
    setImageUrl('');
    setRecipesList([]);
    setIsOpen(true);
  };

  const handleOpenEdit = (food: any) => {
    setEditingFoodId(food.id);
    setName(food.name);
    setDescription(food.description || '');
    setCategoryId(String(food.category_id));
    setPrice(String(food.price));
    setGst(String(food.gst));
    setDiscount(String(food.discount));
    setPreparationTime(String(food.preparation_time));
    setIsVeg(food.is_veg);
    setSpicyLevel(String(food.spicy_level));
    setImageUrl(food.images?.[0]?.url || '');
    setRecipesList(
      food.recipes?.map((r: any) => ({
        inventory_id: String(r.inventory_id),
        quantity: r.quantity
      })) || []
    );
    setIsOpen(true);
  };

  const handleDelete = async (id: number) => {
    if (!window.confirm('Are you sure you want to delete this food item?')) return;
    try {
      await api.delete(`/menu/foods/${id}`);
      toast.success('Food item deleted successfully');
      refetchFoods();
    } catch (err) {
      toast.error('Failed to delete item.');
    }
  };

  const handleAddRecipeIngredient = () => {
    setRecipesList([...recipesList, { inventory_id: '', quantity: 0 }]);
  };

  const handleRemoveRecipeIngredient = (index: number) => {
    setRecipesList(recipesList.filter((_, i) => i !== index));
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!name || !price || !categoryId) {
      toast.error('Please fill in required fields: Name, Price, Category');
      return;
    }

    const payload = {
      name,
      description,
      category_id: Number(categoryId),
      price: Number(price),
      gst: Number(gst),
      discount: Number(discount),
      is_available: true,
      preparation_time: Number(preparationTime),
      is_veg: isVeg,
      spicy_level: Number(spicyLevel),
      images: imageUrl ? [imageUrl] : [],
      recipes: recipesList.filter(r => r.inventory_id !== '').map(r => ({
        inventory_id: Number(r.inventory_id),
        quantity: Number(r.quantity)
      }))
    };

    try {
      if (editingFoodId) {
        await api.put(`/menu/foods/${editingFoodId}`, payload);
        toast.success('Food item updated successfully');
      } else {
        await api.post('/menu/foods', payload);
        toast.success('Food item created successfully');
      }
      setIsOpen(false);
      refetchFoods();
    } catch (err: any) {
      toast.error(err.response?.data?.detail || 'Failed to save food item');
    }
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex justify-between items-center">
        <div>
          <h1 className="text-3xl font-extrabold text-slate-100 tracking-tight">Menu Catalog Management</h1>
          <p className="text-slate-400 text-xs mt-1">Configure food items, category cards, and recipe formulas.</p>
        </div>
        <div className="flex gap-2">
          <Button variant="secondary" onClick={() => { refetchCategories(); refetchFoods(); }} className="h-10">
            <RefreshCw size={14} className="mr-2" />
            Reload Catalog
          </Button>
          <Button variant="primary" onClick={handleOpenAdd} className="h-10">
            <Plus size={14} className="mr-2" />
            Add Food Item
          </Button>
        </div>
      </div>

      {/* Main Foods Table */}
      <Card>
        <CardContent className="pt-6">
          {isLoading ? (
            <div className="space-y-3">
              {[1, 2, 3].map((i) => (
                <div key={i} className="h-12 bg-slate-900/40 rounded-xl animate-pulse" />
              ))}
            </div>
          ) : foods && foods.length > 0 ? (
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Food Name</TableHead>
                  <TableHead>Category</TableHead>
                  <TableHead>Rate (Rs.)</TableHead>
                  <TableHead>Discount / GST</TableHead>
                  <TableHead>Diet / Spice</TableHead>
                  <TableHead>Recipes</TableHead>
                  <TableHead className="text-right">Actions</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {foods.map((food: any) => (
                  <TableRow key={food.id}>
                    <TableCell>
                      <div className="font-bold text-slate-200">{food.name}</div>
                      <div className="text-[10px] text-slate-500 line-clamp-1">{food.description || 'No description'}</div>
                    </TableCell>
                    <TableCell>
                      <Badge>{food.category?.name || 'N/A'}</Badge>
                    </TableCell>
                    <TableCell className="font-black text-slate-200">
                      Rs. {food.price.toFixed(2)}
                    </TableCell>
                    <TableCell className="text-xs text-slate-400">
                      {food.discount > 0 ? `${food.discount}% Off` : 'None'} / {food.gst}% GST
                    </TableCell>
                    <TableCell>
                      <div className="flex items-center gap-1.5 text-xs">
                        <span className={`inline-block w-2.5 h-2.5 border rounded-sm ${
                          food.is_veg ? 'bg-emerald-500 border-emerald-600' : 'bg-red-500 border-red-600'
                        }`} />
                        <span className="text-slate-400">Spicy: {food.spicy_level}</span>
                      </div>
                    </TableCell>
                    <TableCell>
                      <span className="text-xs font-semibold text-pink-400">
                        {food.recipes?.length || 0} ingredients
                      </span>
                    </TableCell>
                    <TableCell className="text-right space-x-1.5">
                      <Button size="sm" variant="ghost" className="p-2 h-8" onClick={() => handleOpenEdit(food)}>
                        <Edit size={14} className="text-violet-400" />
                      </Button>
                      <Button size="sm" variant="ghost" className="p-2 h-8 hover:bg-red-950/20" onClick={() => handleDelete(food.id)}>
                        <Trash size={14} className="text-red-400" />
                      </Button>
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          ) : (
            <div className="text-center py-12 text-slate-500 text-xs">
              No food items added in the catalog. Add one now to populate menu cards.
            </div>
          )}
        </CardContent>
      </Card>

      {/* Add / Edit Dialog */}
      <Dialog
        isOpen={isOpen}
        onClose={() => setIsOpen(false)}
        title={editingFoodId ? 'Modify Food Details & Recipe' : 'Add New Food Item & Recipe Mapping'}
      >
        <form onSubmit={handleSave} className="space-y-4 text-xs">
          {/* Row 1 */}
          <div className="grid grid-cols-2 gap-3">
            <div className="space-y-1">
              <label className="text-[10px] font-bold text-slate-400 uppercase">Food Name *</label>
              <Input placeholder="e.g. Garlic Naan" value={name} onChange={(e) => setName(e.target.value)} required />
            </div>
            <div className="space-y-1">
              <label className="text-[10px] font-bold text-slate-400 uppercase">Category *</label>
              <Select value={categoryId} onChange={(e) => setCategoryId(e.target.value)} required>
                <option value="">Select category...</option>
                {categories?.map((cat: any) => (
                  <option key={cat.id} value={cat.id}>{cat.name}</option>
                ))}
              </Select>
            </div>
          </div>

          {/* Description */}
          <div className="space-y-1">
            <label className="text-[10px] font-bold text-slate-400 uppercase">Description</label>
            <Input placeholder="e.g. baked in a clay tandoor and brushed with rich garlic butter" value={description} onChange={(e) => setDescription(e.target.value)} />
          </div>

          {/* Pricing Details */}
          <div className="grid grid-cols-3 gap-2">
            <div className="space-y-1">
              <label className="text-[10px] font-bold text-slate-400 uppercase">Rate (Rs.) *</label>
              <Input type="number" step="0.01" placeholder="99.00" value={price} onChange={(e) => setPrice(e.target.value)} required />
            </div>
            <div className="space-y-1">
              <label className="text-[10px] font-bold text-slate-400 uppercase">Discount (%)</label>
              <Input type="number" placeholder="0" value={discount} onChange={(e) => setDiscount(e.target.value)} />
            </div>
            <div className="space-y-1">
              <label className="text-[10px] font-bold text-slate-400 uppercase">GST Rate (%)</label>
              <Select value={gst} onChange={(e) => setGst(e.target.value)}>
                <option value="0">0%</option>
                <option value="5">5% (Standard)</option>
                <option value="12">12%</option>
                <option value="18">18%</option>
              </Select>
            </div>
          </div>

          {/* Cooking Details */}
          <div className="grid grid-cols-3 gap-2">
            <div className="space-y-1">
              <label className="text-[10px] font-bold text-slate-400 uppercase">Prep Time (min)</label>
              <Input type="number" placeholder="15" value={preparationTime} onChange={(e) => setPreparationTime(e.target.value)} />
            </div>
            <div className="space-y-1">
              <label className="text-[10px] font-bold text-slate-400 uppercase">Spice Level</label>
              <Select value={spicyLevel} onChange={(e) => setSpicyLevel(e.target.value)}>
                <option value="0">0: Sweet / Mild</option>
                <option value="1">1: Medium</option>
                <option value="2">2: Hot & Spicy</option>
                <option value="3">3: Extra Hot</option>
              </Select>
            </div>
            <div className="space-y-1">
              <label className="text-[10px] font-bold text-slate-400 uppercase">Diet Preference</label>
              <Select value={isVeg ? 'true' : 'false'} onChange={(e) => setIsVeg(e.target.value === 'true')}>
                <option value="true">Veg 🟢</option>
                <option value="false">Non-Veg 🔴</option>
              </Select>
            </div>
          </div>

          <div className="space-y-1">
            <label className="text-[10px] font-bold text-slate-400 uppercase">Image URL (Optional)</label>
            <Input placeholder="https://example.com/food.jpg" value={imageUrl} onChange={(e) => setImageUrl(e.target.value)} />
          </div>

          {/* Recipe Ingredients Links */}
          <div className="border-t border-white/5 pt-4 space-y-3">
            <div className="flex justify-between items-center">
              <span className="font-bold text-[10px] uppercase text-slate-400 tracking-wider">Configure Ingredients Recipe (For auto-reducing stock)</span>
              <Button size="sm" type="button" variant="outline" className="h-6 text-[9px] py-0 px-2 border-pink-500/30 text-pink-400" onClick={handleAddRecipeIngredient}>
                Add Ingredient Link
              </Button>
            </div>

            {recipesList.map((rec, idx) => {
              const matchedIng = inventory?.find(i => String(i.id) === rec.inventory_id);
              const unitLabel = matchedIng ? matchedIng.unit : 'unit';

              return (
                <div key={idx} className="flex gap-2 items-center">
                  <Select
                    className="flex-1"
                    value={rec.inventory_id}
                    onChange={(e) => {
                      const next = [...recipesList];
                      next[idx].inventory_id = e.target.value;
                      setRecipesList(next);
                    }}
                  >
                    <option value="">Select ingredient...</option>
                    {inventory?.map((i) => (
                      <option key={i.id} value={i.id}>{i.name} ({i.unit})</option>
                    ))}
                  </Select>

                  <div className="flex items-center gap-1.5 w-1/3">
                    <Input
                      type="number"
                      step="0.001"
                      placeholder="Qty"
                      value={rec.quantity || ''}
                      onChange={(e) => {
                        const next = [...recipesList];
                        next[idx].quantity = Number(e.target.value);
                        setRecipesList(next);
                      }}
                    />
                    <span className="text-[10px] text-slate-400 font-bold shrink-0">{unitLabel}</span>
                  </div>

                  <button
                    type="button"
                    onClick={() => handleRemoveRecipeIngredient(idx)}
                    className="p-2 text-slate-500 hover:text-red-400 bg-slate-900 rounded-lg"
                  >
                    <X size={14} />
                  </button>
                </div>
              );
            })}
          </div>

          {/* Form Actions */}
          <div className="flex gap-2 justify-end border-t border-white/5 pt-4">
            <Button type="button" variant="secondary" onClick={() => setIsOpen(false)}>
              Cancel
            </Button>
            <Button type="submit" variant="primary">
              {editingFoodId ? 'Save Changes' : 'Create Item'}
            </Button>
          </div>
        </form>
      </Dialog>
    </div>
  );
}
