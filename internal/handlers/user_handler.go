package handlers

import (
	"errors"
	"go_bengkel/internal/dto"
	"go_bengkel/internal/services"
	"net/http"
	"strconv"

	"github.com/gin-gonic/gin"
	"gorm.io/gorm"
)

type UserHandler struct {
	userService services.UserService
}

func NewUserHandler(userService services.UserService) *UserHandler {
	return &UserHandler{userService}
}

// Login godoc
//
//	@Summary		Login user
//	@Description	Melakukan autentikasi user dan mengembalikan JWT token.
//	@Tags			Authentication
//	@Accept			json
//	@Produce		json
//	@Param			request	body		dto.UserLogin	true	"Login Request"
//	@Success		200		{object}	map[string]interface{} 
//	@Failure		400		{object}	dto.ErrorResponse 
//	@Failure		401		{object}	dto.ErrorResponse 
//	@Router			/auth/login [post]
func (h *UserHandler) Login(c *gin.Context) {
	var req dto.UserLogin

	if err := c.ShouldBindJSON(&req); err != nil {
		c.JSON(http.StatusBadRequest, gin.H{
			"error": err.Error(),
		})
		return
	}

	token, user, err := h.userService.Login(req)
	if err != nil {
		c.JSON(http.StatusUnauthorized, gin.H{
			"error": err.Error(),
		})
		return
	}

	c.JSON(http.StatusOK, gin.H{
		"message": "login success",
		"token":   token,
		"user": gin.H{
			"id":    user.ID,
			"name":  user.Name,
			"email": user.Email,
			"role":  user.Role.Name,
		},
	})
}

// Create godoc
//
//	@Summary		Register new user
//	@Description	Membuat akun user baru.
//	@Tags			Users
//	@Accept			json
//	@Produce		json
//	@Param			request	body		dto.UserRegister	true	"Register Request"
//	@Success		201		{object}	map[string]interface{} 
//	@Failure		400		{object}	dto.ErrorResponse 
//	@Failure		409		{object}	dto.ErrorResponse 
//	@Router			/auth/register [post]
func (h *UserHandler) Create(c *gin.Context) {
	var req dto.UserRegister
	if err := c.ShouldBindJSON(&req); err != nil {
		c.JSON(http.StatusBadRequest, gin.H{"error": err.Error()})
		return
	}

	user, err := h.userService.CreateUser(req)
	if err != nil {
		if errors.Is(err, services.ErrPlateNotRegistered) {
			c.JSON(http.StatusNotFound, gin.H{"error": err.Error()})
			return
		}
		c.JSON(http.StatusConflict, gin.H{"error": "email already exist"})
		return
	}

	response := dto.ToUserResponse(*user)

	c.JSON(http.StatusCreated, gin.H{
		"message": "user created",
		"user":    response,
	})
}

// FindAll godoc
//
//	@Summary		Get all users
//	@Description	Mengambil seluruh data user.
//	@Tags			Users
//	@Produce		json
//	@Param			page	query 	int 	false	"page number (default: 1)"
//	@param			limit	query 	int		false	"total data per page (default: 5)"
//	@Success		200	{object}	map[string]interface{} 
//	@Failure		500	{object}	dto.ErrorResponse 
//	@Router			/users [get]
//	@Security 		BearerAuth
func (h *UserHandler) FindAll(c *gin.Context) {	
	page, _ := strconv.Atoi(c.DefaultQuery("page", "1"))
	limit, _ := strconv.Atoi(c.DefaultQuery("limit", "5"))

	result, err := h.userService.GetUsers(page, limit)
	if err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{
			"error": err.Error(),
		})
		return
	}

	userDTO := dto.ToUserResponses(result.Data)

	response := dto.ToPaginatedResponse(userDTO, result)

	c.JSON(http.StatusOK, response)
}

// FindByID godoc
//
//	@Summary		Get user by ID
//	@Description	Mengambil data user berdasarkan ID.
//	@Tags			Users
//	@Produce		json
//	@Param			id	path		int	true	"User ID"
//	@Success		200	{object}	map[string]interface{} 
//	@Failure		400	{object}	dto.ErrorResponse 
//	@Failure		404	{object}	dto.ErrorResponse 
//	@Router			/users/{id} [get]
//	@Security 		BearerAuth
func (h *UserHandler) FindByID(c *gin.Context) {
	tempID, err := strconv.Atoi(c.Param("id"))

	if err != nil {
		c.JSON(http.StatusBadRequest, gin.H{
			"error": "invalid id",
		})
		return
	}

	id := uint(tempID)

	user, err := h.userService.GetUserByID(id)
	if err != nil {
		c.JSON(http.StatusNotFound, gin.H{
			"error": "user not found",
		})
		return
	}

	response := dto.ToUserResponse(*user)

	c.JSON(http.StatusOK, gin.H{
		"user": response,
	})
}

// Delete godoc
//
//	@Summary		Delete user
//	@Description	Menghapus user berdasarkan ID.
//	@Tags			Users
//	@Produce		json
//	@Param			id	path		int	true	"User ID"
//	@Success		200	{object}	map[string]string
//	@Failure		400	{object}	dto.ErrorResponse
//	@Failure		404	{object}	dto.ErrorResponse
//	@Failure		500	{object}	dto.ErrorResponse
//	@Router			/users/{id} [delete]
//	@Security 		BearerAuth
func (h *UserHandler) Delete(c *gin.Context) {
	tempID, err := strconv.Atoi(c.Param("id"))
	if err != nil {
		c.JSON(http.StatusBadRequest, gin.H{
			"error": "invalid id",
		})
		return
	}

	id := uint(tempID)

	if err := h.userService.DeleteUserByID(id); err != nil {

		if errors.Is(err, gorm.ErrRecordNotFound) {
			c.JSON(http.StatusNotFound, gin.H{
				"error": "user not found",
			})

		} else {
			c.JSON(http.StatusInternalServerError, gin.H{
				"error": "failed to delete user",
			})
		}
		return
	}

	c.JSON(http.StatusOK, gin.H{
		"message": "user has been deleted",
	})
}

// ChangePassword godoc
//
//  @Summary        Change User Password
//  @Description    Mengubah password untuk user yang sedang login.
//  @Tags           Users
//  @Security       BearerAuth
//  @Accept         json
//  @Produce        json
//  @Param          request body dto.ChangePasswordRequest true "Data Update Password"
//  @Success        200 {object} map[string]string 
//  @Failure        400 {object} dto.ErrorResponse 
//  @Failure        401 {object} dto.ErrorResponse 
//  @Router         /users/me/password [put]
func (h *UserHandler) ChangePassword(c *gin.Context) {
	userID := c.GetUint("userID")

	var req dto.ChangePasswordRequest

	if err := c.ShouldBindJSON(&req); err != nil {
		c.JSON(http.StatusBadRequest, gin.H{
			"error": err.Error(),
		})
		return
	}

	if err := h.userService.ChangePassword(userID, req); err != nil {
				c.JSON(http.StatusBadRequest, gin.H{
			"error": err.Error(),
		})
		return
	}

	c.JSON(http.StatusOK, gin.H{
        "message": "password changed successfully",
    })
}
